package agents

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

func isFile(path string) bool {
	info, err := os.Stat(path)
	return err == nil && info.Mode().IsRegular()
}

func policies(root, branch string, meta AgentMeta) []string {
	candidates := []string{filepath.Join(root, "AGENTS.md")}
	if meta.Guide != "" {
		candidates = append(candidates, filepath.Join(root, meta.Guide))
	}
	if branch != "" && filepath.IsLocal(branch) && filepath.Clean(branch) == branch {
		for _, slot := range Slots() {
			candidates = append(candidates, filepath.Join(root, "worktrees", branch, slot, "AGENTS.md"))
		}
	}
	var paths []string
	for _, path := range candidates {
		if isFile(path) {
			paths = append(paths, path)
		}
	}
	return paths
}

func bootstrap(paths []string) string {
	var b strings.Builder
	for _, path := range paths {
		fmt.Fprintf(&b, "Read this policy before you act: %q\n", path)
	}
	b.WriteString("Policies are named again when they change or your session restarts. This chat is where the team delivers stories; it grants no merge, production or permission authority.\n")
	return b.String()
}

func CheckConfig(root string) error {
	var problems []error
	for _, id := range AllAgents {
		meta := Registry[id]
		if meta.Guide != "" && !isFile(filepath.Join(root, meta.Guide)) {
			problems = append(problems, fmt.Errorf("%s: missing role guide %s", id, meta.Guide))
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		out, err := exec.CommandContext(ctx, meta.Binary(), "--version").Output()
		cancel()
		if err != nil || strings.TrimSpace(string(out)) == "" {
			problems = append(problems, fmt.Errorf("%s: %s CLI version unavailable (%v)", id, meta.Binary(), err))
			continue
		}
		fmt.Printf("%s %s\n", id, strings.TrimSpace(string(out)))
	}
	for _, r := range Repos {
		if info, err := os.Stat(RepoDir(root, r)); err != nil || !info.IsDir() {
			problems = append(problems, fmt.Errorf("repo %s: %s is not a directory", r.Slot, RepoDir(root, r)))
		}
	}
	return errors.Join(problems...)
}

func RepoDir(root string, r Repo) string {
	if filepath.IsAbs(r.Path) {
		return r.Path
	}
	return filepath.Join(root, r.Path)
}
