package main

import (
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

func git(dir string, env []string, args ...string) (string, error) {
	cmd := exec.Command("git", append([]string{"-C", dir}, args...)...)
	cmd.Env = append(os.Environ(), env...)
	out, err := cmd.Output()
	return strings.TrimSpace(string(out)), err
}

// treeOf hashes committed, uncommitted and untracked files in a scratch index, so the real index is untouched.
func treeOf(dir string) (string, error) {
	gitDir, err := git(dir, nil, "rev-parse", "--absolute-git-dir")
	if err != nil {
		return "", err
	}
	scratch, err := os.CreateTemp("", "factory-index-*")
	if err != nil {
		return "", err
	}
	defer os.Remove(scratch.Name())
	if index, err := os.ReadFile(filepath.Join(gitDir, "index")); err == nil {
		_, _ = scratch.Write(index)
	}
	scratch.Close()
	env := []string{"GIT_INDEX_FILE=" + scratch.Name()}
	if _, err := git(dir, env, "add", "-A"); err != nil {
		return "", err
	}
	return git(dir, env, "write-tree")
}

func mainTree(dir string) string {
	for _, ref := range []string{"main^{tree}", "origin/main^{tree}"} {
		if tree, err := git(dir, nil, "rev-parse", ref); err == nil {
			return tree
		}
	}
	return ""
}

func runGates(args []string, root, dbPath string, out io.Writer) error {
	if len(args) != 1 || !filepath.IsLocal(args[0]) {
		return errors.New("usage: factory gates <branch>")
	}
	branch := args[0]
	results := filepath.Join(root, ".factory", "gates")
	if err := os.MkdirAll(results, 0o755); err != nil {
		return err
	}
	found, failed := false, false
	type gateArtifact struct {
		slot, tree, cmd, status, logPath string
	}
	var artifacts []gateArtifact
	var summaryParts []string
	var st *store.Store
	if dbPath != "" {
		if _, err := os.Stat(dbPath); err == nil {
			if opened, err := store.Open(dbPath); err == nil {
				st = opened
				defer st.Close()
			}
		}
	}
	mode := agents.MemoryMode()
	who := os.Getenv("FACTORY_AGENT")
	if who == "" {
		who = agents.Sponsor
	}
	for _, repo := range agents.Repos {
		dir := filepath.Join(root, "worktrees", branch, repo.Slot)
		if info, err := os.Stat(dir); err != nil || !info.IsDir() {
			continue
		}
		found = true
		tree, err := treeOf(dir)
		if err != nil {
			return fmt.Errorf("%s: hash worktree: %w", repo.Slot, err)
		}
		switch {
		case tree == mainTree(dir):
			fmt.Fprintf(out, "SKIP %s: identical to main\n", repo.Slot)
			continue
		case repo.Gates == "":
			fmt.Fprintf(out, "SKIP %s: no gates configured\n", repo.Slot)
			continue
		}
		resultPath := filepath.Join(results, repo.Slot+"-"+tree)
		passed, log, err := gate(repo, dir, tree, resultPath, out)
		if err != nil {
			return err
		}
		if st != nil && log != nil {
			if err := st.RecordGateResult(branch, repo.Slot, tree, agents.ArmName(mode), passed); err != nil {
				fmt.Fprintf(out, "warning: gate result not recorded: %v\n", err)
			}
		}
		short := tree
		if len(short) > 8 {
			short = short[:8]
		}
		status := "PASS"
		logPath := resultPath
		if !passed {
			status = "FAIL"
			logPath = resultPath + ".log"
		}
		summaryParts = append(summaryParts, fmt.Sprintf("%s %s@%s", status, repo.Slot, short))
		if !passed {
			id := ""
			if mode == agents.ModeLean && st != nil {
				chID, _, _ := st.ChannelIDByBranch(branch)
				// A log holding secrets or personal data is rejected here and stays in its file only.
				ev, err := st.RecordArtifact(store.MemoryInput{
					Kind: "gate_log", Scope: "repo:" + repo.Slot, ChannelID: chID, CommitSHA: short,
					Title: fmt.Sprintf("FAIL log %s@%s", repo.Slot, short), Body: tailBytes(string(log), maxArtifactBytes),
					Actor: strings.ToUpper(who),
				}, "", "")
				if err == nil {
					id = ev.ID
				}
			}
			printFailure(out, repo, tree, logPath, id, mode, string(log))
		}
		artifacts = append(artifacts, gateArtifact{slot: repo.Slot, tree: tree, cmd: repo.Gates, status: status, logPath: logPath})
		failed = failed || !passed
	}
	if len(summaryParts) > 0 && st != nil {
		chID, hasCh, _ := st.ChannelIDByBranch(branch)
		if hasCh {
			_, _ = st.UpsertWorkState(store.WorkState{
				ChannelID:       chID,
				Branch:          branch,
				LastGateSummary: strings.Join(summaryParts, "; "),
			}, strings.ToUpper(who), "gate", 0, 0)
		}
		// Materialize each gate execution as a typed canonical artifact object.
		for _, a := range artifacts {
			short := a.tree
			if len(short) > 12 {
				short = short[:12]
			}
			_, _ = st.RecordArtifact(store.MemoryInput{
				Kind:      "gate_log",
				Scope:     "repo:" + a.slot,
				Title:     fmt.Sprintf("%s %s@%s", a.status, a.slot, short),
				Body:      fmt.Sprintf("status: %s\nbranch: %s\ntree: %s\ncommand: %s\nresult_path: %s", a.status, branch, a.tree, a.cmd, a.logPath),
				Actor:     strings.ToUpper(who),
				ChannelID: chID,
				CommitSHA: short,
			}, "", "")
		}
	}
	switch {
	case !found:
		return fmt.Errorf("no worktrees under %s", filepath.Join(root, "worktrees", branch))
	case failed:
		return errors.New("gates failed")
	}
	return nil
}

// gate runs a repo's gates once per tree state; log is nil when a stored pass was replayed.
func gate(repo agents.Repo, dir, tree, result string, out io.Writer) (passed bool, log []byte, err error) {
	lock, err := os.OpenFile(result+".lock", os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return false, nil, err
	}
	defer lock.Close()
	if err := syscall.Flock(int(lock.Fd()), syscall.LOCK_EX); err != nil {
		return false, nil, err
	}
	if stored, err := os.ReadFile(result); err == nil && len(stored) > 0 {
		fmt.Fprintf(out, "%s (stored result: the tree is unchanged since it passed)\n", strings.TrimSpace(string(stored)))
		return true, nil, nil
	}
	cmd := exec.Command("bash", "-c", repo.Gates)
	cmd.Dir = dir
	log, err = cmd.CombinedOutput()
	if log == nil {
		log = []byte{}
	}
	if err != nil {
		_ = os.WriteFile(result+".log", log, 0o644)
		return false, log, nil
	}
	line := fmt.Sprintf("PASS %s tree %.12s: %s", repo.Slot, tree, repo.Gates)
	fmt.Fprintln(out, line)
	return true, log, os.WriteFile(result, []byte(line+"\n"), 0o644)
}

// maxArtifactBytes keeps one runaway log from bloating the database; the end of a log holds the failure.
const maxArtifactBytes = 256 << 10

func tailBytes(s string, n int) string {
	if len(s) > n {
		s = strings.ToValidUTF8(s[len(s)-n:], "")
	}
	return s
}

var failureLine = regexp.MustCompile(`(?i)\b(fail|failed|error|panic)\b|--- FAIL`)

// printFailure shows the last 60 lines, or in lean mode a short summary that points at the full log.
func printFailure(out io.Writer, repo agents.Repo, tree, logPath, artifactID, mode, log string) {
	// Line numbers match the stored artifact, whose body is trimmed.
	lines := strings.Split(strings.TrimSpace(log), "\n")
	fmt.Fprintf(out, "FAIL %s tree %.12s: %s\n", repo.Slot, tree, repo.Gates)
	if mode != agents.ModeLean {
		fmt.Fprintf(out, "%s\n(full log: %s)\n", strings.Join(lines[max(0, len(lines)-60):], "\n"), logPath)
		return
	}
	var picked []string
	for i, l := range lines {
		if len(picked) < 3 && failureLine.MatchString(l) {
			picked = append(picked, fmt.Sprintf("%d: %.200s", i+1, l))
		}
	}
	if len(picked) == 0 {
		for i := max(0, len(lines)-3); i < len(lines); i++ {
			picked = append(picked, fmt.Sprintf("%d: %.200s", i+1, lines[i]))
		}
	}
	fmt.Fprintln(out, strings.Join(picked, "\n"))
	if artifactID != "" && len(log) <= maxArtifactBytes {
		fmt.Fprintf(out, "(%d lines; artifact_id %s: `factory memory show %s --lines from:to`)\n", len(lines), artifactID, artifactID)
		return
	}
	fmt.Fprintf(out, "(%d lines; full log: %s)\n", len(lines), logPath)
}
