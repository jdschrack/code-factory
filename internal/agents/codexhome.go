package agents

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

var tomlTable = regexp.MustCompile(`^\s*\[+\s*"?([^\].". ]+)`)

func stripHooksTable(config string) string {
	var kept []string
	inHooks := false
	for _, line := range strings.Split(config, "\n") {
		if m := tomlTable.FindStringSubmatch(line); m != nil {
			inHooks = m[1] == "hooks"
		}
		if !inHooks {
			kept = append(kept, line)
		}
	}
	return strings.Join(kept, "\n")
}

func factoryCodexHome(factoryRoot string) (string, error) {
	factory, err := filepath.EvalSymlinks(factoryRoot)
	if err != nil {
		return "", err
	}
	chat, err := filepath.EvalSymlinks(filepath.Join(factory, ".factory"))
	if err != nil {
		return "", err
	}
	if filepath.Dir(chat) != factory {
		return "", fmt.Errorf(".factory resolves outside the factory root: %s", chat)
	}
	return filepath.Join(chat, "codex-home"), nil
}

// The hooks inject "never use Bash" guidance that stalls review agents; everything else (auth, sessions, MCP servers) is shared with the user's home.
func prepareCodexHome(src, dst string) error {
	if err := os.MkdirAll(dst, 0o700); err != nil {
		return err
	}
	entries, err := os.ReadDir(src)
	if err != nil {
		return err
	}
	for _, e := range entries {
		name := e.Name()
		if name == "config.toml" || name == "AGENTS.md" || strings.HasSuffix(name, ".bak") {
			continue
		}
		link := filepath.Join(dst, name)
		if _, err := os.Lstat(link); err == nil {
			continue
		}
		if err := os.Symlink(filepath.Join(src, name), link); err != nil {
			return err
		}
	}
	config, err := os.ReadFile(filepath.Join(src, "config.toml"))
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(dst, "config.toml.*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.WriteString(stripHooksTable(string(config))); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), filepath.Join(dst, "config.toml"))
}
