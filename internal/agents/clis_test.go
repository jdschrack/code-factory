package agents

import (
	"context"
	"os"
	"path/filepath"
	"reflect"
	"slices"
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

func TestBuiltinCLIsHaveNoHardcodedFakeModels(t *testing.T) {
	for _, b := range BuiltinCLIs() {
		if len(b.Models) != 0 {
			t.Fatalf("builtin CLI %q still has hardcoded models %v; models should come from the binary", b.ID, b.Models)
		}
	}
}

func TestBinaryModelAndSubagentDiscoveryParsers(t *testing.T) {
	// agy models & agents (with spinner carriage return and tabs)
	agyModels := parseAgyModels([]byte("\r⠋ Fetching available models...\rgemini-4-neon-high\tGemini Neon (High)\nclaude-opus-5-5-high   Claude Opus 5.5 (High)\n"))
	wantAgyModels := []CLIModel{
		{ID: "gemini-4-neon-high", Label: "Gemini Neon (High)"},
		{ID: "claude-opus-5-5-high", Label: "Claude Opus 5.5 (High)"},
	}
	if !reflect.DeepEqual(agyModels, wantAgyModels) {
		t.Fatalf("parseAgyModels = %+v, want %+v", agyModels, wantAgyModels)
	}

	agyAgents := parseAgyAgents([]byte("reviewer\tCode Reviewer\tReviews diffs\nplanner   Plans work\n"))
	wantAgyAgents := []CLISubagent{
		{ID: "reviewer", Label: "Code Reviewer", Description: "Reviews diffs", Source: "cli"},
		{ID: "planner", Description: "Plans work", Source: "cli"},
	}
	if !reflect.DeepEqual(agyAgents, wantAgyAgents) {
		t.Fatalf("parseAgyAgents = %+v, want %+v", agyAgents, wantAgyAgents)
	}

	// codex debug models (filters visibility=hide, sorts by priority)
	codexRaw := []byte(`{"models":[
		{"slug":"gpt-6-sol","display_name":"GPT-6-Sol","visibility":"list","priority":7},
		{"slug":"secret-hidden","display_name":"Hidden","visibility":"hide","priority":1},
		{"slug":"gpt-6.3-astra","display_name":"GPT-6.3-Astra","visibility":"list","priority":2}
	]}`)
	codexModels, err := parseCodexModels(codexRaw)
	if err != nil {
		t.Fatalf("parseCodexModels: %v", err)
	}
	wantCodex := []CLIModel{
		{ID: "gpt-6.3-astra", Label: "GPT-6.3-Astra"},
		{ID: "gpt-6-sol", Label: "GPT-6-Sol"},
	}
	if !reflect.DeepEqual(codexModels, wantCodex) {
		t.Fatalf("parseCodexModels = %+v, want %+v", codexModels, wantCodex)
	}

	// claude -p --output-format json /model
	claudeRaw := []byte(`{"is_error":false,"result":"Current model: ` + "`Fable 5.2`" + `\nUsage: /model <name>. Available: sonnet, opus, haiku, fable, best, sonnet[1m], default, or a full model ID."}`)
	claudeModels, err := parseClaudeModels(claudeRaw)
	if err != nil {
		t.Fatalf("parseClaudeModels: %v", err)
	}
	wantClaude := []CLIModel{
		{ID: "sonnet"}, {ID: "opus"}, {ID: "haiku"}, {ID: "fable"}, {ID: "best"}, {ID: "sonnet[1m]"}, {ID: "default"},
	}
	if !reflect.DeepEqual(claudeModels, wantClaude) {
		t.Fatalf("parseClaudeModels = %+v, want %+v", claudeModels, wantClaude)
	}

	// opencode models & debug agents (filters hidden=true)
	ocModels := parseOpenCodeModels([]byte("opencode/big-pickle\nnvidia/minimax-m3.1-flash\n"))
	if len(ocModels) != 2 || ocModels[0].ID != "opencode/big-pickle" {
		t.Fatalf("parseOpenCodeModels = %+v", ocModels)
	}
	ocAgents, err := parseOpenCodeAgents([]byte(`[
		{"id":"build","name":"Build","description":"Default agent","mode":"primary","hidden":false},
		{"id":"compaction","name":"Compaction","mode":"primary","hidden":true},
		{"id":"explore","name":"Explore","description":"Fast exploration","mode":"subagent","hidden":false}
	]`))
	if err != nil {
		t.Fatalf("parseOpenCodeAgents: %v", err)
	}
	wantOCAgents := []CLISubagent{
		{ID: "build", Label: "Build", Description: "Default agent", Source: "primary"},
		{ID: "explore", Label: "Explore", Description: "Fast exploration", Source: "subagent"},
	}
	if !reflect.DeepEqual(ocAgents, wantOCAgents) {
		t.Fatalf("parseOpenCodeAgents = %+v, want %+v", ocAgents, wantOCAgents)
	}
}

func TestProbeBinaryWithOptionsAndCLIAgentArgs(t *testing.T) {
	tmp := t.TempDir()

	// Stub agy binary reporting version, models, and agents.
	fakeAgy := filepath.Join(tmp, "agy")
	script := `#!/bin/sh
case "$1" in
  --version) echo "agy 1.2.3" ;;
  models) printf "gemini-4-neon-high\tGemini Neon (High)\nclaude-sonnet-5-5-high\tClaude Sonnet 5.5 (High)\n" ;;
  agents) printf "reviewer\tCode reviewer\n" ;;
esac
`
	if err := os.WriteFile(fakeAgy, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	probed := ProbeBinaryWithOptions(context.Background(), fakeAgy, "agy", "agy", tmp)
	if !probed.Found || probed.Version != "agy 1.2.3" {
		t.Fatalf("probed = %+v", probed)
	}
	if len(probed.DetectedModels) != 2 || probed.DetectedModels[0].ID != "gemini-4-neon-high" {
		t.Fatalf("DetectedModels = %+v", probed.DetectedModels)
	}
	if len(probed.DetectedAgents) != 1 || probed.DetectedAgents[0].ID != "reviewer" {
		t.Fatalf("DetectedAgents = %+v", probed.DetectedAgents)
	}

	// Project-local .claude/agents/*.md discovery.
	claudeDir := filepath.Join(tmp, ".claude", "agents")
	if err := os.MkdirAll(claudeDir, 0o755); err != nil {
		t.Fatal(err)
	}
	agentDoc := "---\nname: Security Auditor\ndescription: Checks auth and input validation\n---\nAudit everything.\n"
	if err := os.WriteFile(filepath.Join(claudeDir, "sec-audit.md"), []byte(agentDoc), 0o644); err != nil {
		t.Fatal(err)
	}
	foundFiles := discoverAgentFiles([]agentDirSpec{{dir: claudeDir, source: "project"}})
	wantFiles := []CLISubagent{{ID: "sec-audit", Label: "Security Auditor", Description: "Checks auth and input validation", Source: "project"}}
	if !reflect.DeepEqual(foundFiles, wantFiles) {
		t.Fatalf("discoverAgentFiles = %+v, want %+v", foundFiles, wantFiles)
	}

	// Verify --agent flag wiring for built-in and generic CLIs.
	agyArgs := buildCLIArgsWithAgent("agy", nil, "", "", "gemini-4-neon-high", "reviewer", "check diff")
	if !slices.Contains(agyArgs, "--agent") || !slices.Contains(agyArgs, "reviewer") {
		t.Fatalf("agyArgs missing --agent: %v", agyArgs)
	}
	claudeArgs := buildCLIArgsWithAgent("claude", nil, "", "", "sonnet", "sec-audit", "audit")
	if !slices.Contains(claudeArgs, "--agent") || !slices.Contains(claudeArgs, "sec-audit") {
		t.Fatalf("claudeArgs missing --agent: %v", claudeArgs)
	}
	genSpec := CLISpec{Args: []string{"run", "--model", "{{model}}", "--agent", "{{agent}}", "{{prompt}}"}}
	withAgent, _ := buildGenericCLIArgs(genSpec, nil, "", "m1", "explore", "", "", "hi")
	if !reflect.DeepEqual(withAgent, []string{"run", "--model", "m1", "--agent", "explore", "hi"}) {
		t.Fatalf("generic withAgent = %v", withAgent)
	}
	withoutAgent, _ := buildGenericCLIArgs(genSpec, nil, "", "", "", "", "", "hi")
	if !reflect.DeepEqual(withoutAgent, []string{"run", "hi"}) {
		t.Fatalf("generic withoutAgent = %v", withoutAgent)
	}
}
