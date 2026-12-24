package main

import (
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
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
		passed, err := gate(repo, dir, tree, resultPath, out)
		if err != nil {
			return err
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
		artifacts = append(artifacts, gateArtifact{slot: repo.Slot, tree: tree, cmd: repo.Gates, status: status, logPath: logPath})
		failed = failed || !passed
	}
	if len(summaryParts) > 0 && dbPath != "" {
		if _, err := os.Stat(dbPath); err == nil {
			if st, err := store.Open(dbPath); err == nil {
				who := os.Getenv("FACTORY_AGENT")
				if who == "" {
					who = agents.Sponsor
				}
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
				_ = st.Close()
			}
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

func gate(repo agents.Repo, dir, tree, result string, out io.Writer) (bool, error) {
	lock, err := os.OpenFile(result+".lock", os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return false, err
	}
	defer lock.Close()
	if err := syscall.Flock(int(lock.Fd()), syscall.LOCK_EX); err != nil {
		return false, err
	}
	if stored, err := os.ReadFile(result); err == nil && len(stored) > 0 {
		fmt.Fprintf(out, "%s (stored result: the tree is unchanged since it passed)\n", strings.TrimSpace(string(stored)))
		return true, nil
	}
	cmd := exec.Command("bash", "-c", repo.Gates)
	cmd.Dir = dir
	log, err := cmd.CombinedOutput()
	if err != nil {
		_ = os.WriteFile(result+".log", log, 0o644)
		tail := strings.Split(strings.TrimSpace(string(log)), "\n")
		fmt.Fprintf(out, "FAIL %s tree %.12s: %s\n%s\n(full log: %s.log)\n", repo.Slot, tree, repo.Gates,
			strings.Join(tail[max(0, len(tail)-60):], "\n"), result)
		return false, nil
	}
	line := fmt.Sprintf("PASS %s tree %.12s: %s", repo.Slot, tree, repo.Gates)
	fmt.Fprintln(out, line)
	return true, os.WriteFile(result, []byte(line+"\n"), 0o644)
}
