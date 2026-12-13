package main

import (
	_ "embed"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"github.com/jdschrack/code-factory/internal/agents"
)

//go:embed scripts/worktree-up.sh
var upScript string

//go:embed scripts/worktree-down.sh
var downScript string

func runWorktree(script string, args []string, root string, out io.Writer) error {
	root, err := filepath.Abs(root)
	if err != nil {
		return err
	}
	repos := make([]string, len(agents.Repos))
	for i, r := range agents.Repos {
		repos[i] = r.Slot + ":" + agents.RepoDir(root, r)
	}
	cmd := exec.Command("bash", append([]string{"-s", "--"}, args...)...)
	cmd.Stdin = strings.NewReader(script)
	cmd.Env = append(os.Environ(), "FACTORY_ROOT="+root, "FACTORY_REPOS="+strings.Join(repos, "\n"))
	cmd.Stdout, cmd.Stderr = out, os.Stderr
	return cmd.Run()
}
