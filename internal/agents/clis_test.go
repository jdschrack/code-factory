package agents

import (
	"context"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/jdschrack/code-factory/internal/store"
)

func TestCustomCLIGenericExecutionAndReload(t *testing.T) {
	t.Cleanup(func() { _ = Use(TestConfig()) })
	tmp := t.TempDir()

	// Create a fake custom coding agent binary that prints its --version or echoes stdin/args.
	customBin := filepath.Join(tmp, "my-coder.sh")
	script := `#!/bin/sh
if [ "$1" = "--version" ]; then
  echo "my-coder 2.3.4"
  exit 0
fi
printf 'custom-reply:%s\n' "$1"
`
	if err := os.WriteFile(customBin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}

	probe := ProbeBinary(context.Background(), customBin)
	if !probe.Found || probe.Version != "my-coder 2.3.4" || probe.Path != customBin {
		t.Fatalf("ProbeBinary = %+v", probe)
	}

	missing := ProbeBinary(context.Background(), filepath.Join(tmp, "does-not-exist"))
	if missing.Found || missing.Error == "" {
		t.Fatalf("missing ProbeBinary = %+v", missing)
	}

	cfg := TestConfig()
	cfg.CLIs = []CLISpec{{
		ID:        "mycoder",
		Label:     "My Coder",
		Binary:    customBin,
		Protocol:  "generic",
		Args:      []string{"--model", "{{model}}", "{{prompt}}"},
		PromptVia: "arg",
		Models:    []string{"fast"},
	}}
	cfg.Agents = append(cfg.Agents, AgentSpec{
		ID:     "custom",
		CLI:    "mycoder",
		Role:   "Custom specialist",
		Models: []string{"fast"},
	})

	if err := SaveConfig(tmp, cfg); err != nil {
		t.Fatalf("SaveConfig: %v", err)
	}
	loaded, err := LoadConfig(tmp)
	if err != nil {
		t.Fatalf("LoadConfig: %v", err)
	}
	if len(loaded.CLIs) != 1 || loaded.CLIs[0].ID != "mycoder" {
		t.Fatalf("loaded CLIs = %+v", loaded.CLIs)
	}

	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := NewManager(st, tmp)
	defer mgr.Shutdown()

	if err := mgr.ReloadConfig(cfg); err != nil {
		t.Fatalf("ReloadConfig: %v", err)
	}
	if Registry[AgentID("custom")].Binary() != customBin {
		t.Fatalf("custom binary = %q, want %q", Registry[AgentID("custom")].Binary(), customBin)
	}

	// Verify DetectBinaries includes both built-ins and our configured custom CLI.
	detected := DetectBinaries(context.Background(), cfg.CLIs)
	foundCustom := false
	for _, d := range detected {
		if d.ID == "mycoder" && d.Found && d.Version == "my-coder 2.3.4" && d.Source == "custom" {
			foundCustom = true
		}
	}
	if !foundCustom {
		t.Fatalf("DetectBinaries did not report custom CLI: %+v", detected)
	}

	// Verify custom generic CLI executes end-to-end when mentioned.
	ch, err := st.GetChannel("general")
	if err != nil {
		t.Fatal(err)
	}
	_, woken, err := mgr.EnqueueHumanMessage(ch.ID, "@custom hello world")
	if err != nil || !reflect.DeepEqual(woken, []AgentID{AgentID("custom")}) {
		t.Fatalf("woken = %v, err = %v", woken, err)
	}
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		msgs, _ := st.ListMessages(ch.ID, 10)
		for _, m := range msgs {
			if m.Sender == "CUSTOM" && strings.Contains(m.Body, "custom-reply:--model") {
				return
			}
		}
		time.Sleep(20 * time.Millisecond)
	}
	msgs, _ := st.ListMessages(ch.ID, 10)
	t.Fatalf("timed out waiting for custom CLI reply; msgs = %+v", msgs)
}

func TestInstructionFileSafetyAndRoundTrip(t *testing.T) {
	root := t.TempDir()
	for _, bad := range []string{"", "../escape.md", "/etc/passwd", ".git/config"} {
		if err := WriteInstructionFile(root, bad, "x"); err == nil {
			t.Fatalf("WriteInstructionFile(%q) succeeded, want error", bad)
		}
	}
	if err := WriteInstructionFile(root, "agents/planner.md", "# Planner\nPlan carefully.\n"); err != nil {
		t.Fatalf("WriteInstructionFile: %v", err)
	}
	got, err := ReadInstructionFile(root, "agents/planner.md")
	if err != nil || got != "# Planner\nPlan carefully.\n" {
		t.Fatalf("ReadInstructionFile = %q, %v", got, err)
	}
	missing, err := ReadInstructionFile(root, "agents/nonexistent.md")
	if err != nil || missing != "" {
		t.Fatalf("missing ReadInstructionFile = %q, %v", missing, err)
	}
}
