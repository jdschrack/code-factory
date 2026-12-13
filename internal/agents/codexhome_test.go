package agents

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStripHooksTable(t *testing.T) {
	in := "model = 'x'\n[features]\na = 1\n[hooks]\n[[hooks.PreToolUse]]\nmatcher = '.*'\n[[hooks.PreToolUse.hooks]]\ncommand = 'example'\n[hooks.state.\"k\"]\nh = 1\n[mcp_servers.example]\ncommand = 'example'\n"
	got := stripHooksTable(in)
	for _, gone := range []string{"hooks", "matcher", "PreToolUse"} {
		if strings.Contains(got, gone) {
			t.Fatalf("%q survived:\n%s", gone, got)
		}
	}
	for _, kept := range []string{"model = 'x'", "[features]", "[mcp_servers.example]", "command = 'example'"} {
		if !strings.Contains(got, kept) {
			t.Fatalf("%q lost:\n%s", kept, got)
		}
	}
}

func TestPrepareCodexHome(t *testing.T) {
	src, dst := t.TempDir(), filepath.Join(t.TempDir(), "home")
	write := func(name, body string) {
		if err := os.WriteFile(filepath.Join(src, name), []byte(body), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	write("config.toml", "[hooks]\nx = 1\n[mcp_servers.example]\ny = 2\n")
	write("AGENTS.md", "rules")
	write("auth.json", "token")
	write("config.toml.pre.bak", "old")

	for range 2 {
		if err := prepareCodexHome(src, dst); err != nil {
			t.Fatal(err)
		}
	}

	cfg, _ := os.ReadFile(filepath.Join(dst, "config.toml"))
	if strings.Contains(string(cfg), "hooks") || !strings.Contains(string(cfg), "mcp_servers.example") {
		t.Fatalf("config = %q", cfg)
	}
	if got, _ := os.Readlink(filepath.Join(dst, "auth.json")); got != filepath.Join(src, "auth.json") {
		t.Fatalf("auth.json link = %q", got)
	}
	for _, absent := range []string{"AGENTS.md", "config.toml.pre.bak"} {
		if _, err := os.Lstat(filepath.Join(dst, absent)); err == nil {
			t.Fatalf("%s was copied", absent)
		}
	}
}

func TestPrepareCodexHomeReplacesSymlinkedConfig(t *testing.T) {
	src, dst := t.TempDir(), t.TempDir()
	victim := filepath.Join(t.TempDir(), "victim")
	if err := os.WriteFile(victim, []byte("keep"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(src, "config.toml"), []byte("a = 1\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(victim, filepath.Join(dst, "config.toml")); err != nil {
		t.Fatal(err)
	}

	if err := prepareCodexHome(src, dst); err != nil {
		t.Fatal(err)
	}

	if got, _ := os.ReadFile(victim); string(got) != "keep" {
		t.Fatalf("symlink target was overwritten: %q", got)
	}
	if info, err := os.Lstat(filepath.Join(dst, "config.toml")); err != nil || !info.Mode().IsRegular() {
		t.Fatalf("config.toml is not a regular file: %v %v", info, err)
	}
}

func TestFactoryCodexHomeRefusesSymlinkedAgentChat(t *testing.T) {
	root, outside := t.TempDir(), t.TempDir()
	if _, err := factoryCodexHome(root); err == nil {
		t.Fatal("missing .factory was accepted")
	}
	if err := os.Symlink(outside, filepath.Join(root, ".factory")); err != nil {
		t.Fatal(err)
	}
	if got, err := factoryCodexHome(root); err == nil {
		t.Fatalf("symlinked .factory was accepted: %s", got)
	}

	ok := t.TempDir()
	if err := os.Mkdir(filepath.Join(ok, ".factory"), 0o755); err != nil {
		t.Fatal(err)
	}
	got, err := factoryCodexHome(ok)
	if err != nil || filepath.Base(got) != "codex-home" {
		t.Fatalf("got %q, %v", got, err)
	}
}
