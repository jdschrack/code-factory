package web

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jdschrack/code-factory/internal/agents"
)

func TestConfigEndpointsSaveReloadAndProbe(t *testing.T) {
	t.Cleanup(func() { _ = agents.Use(agents.TestConfig()) })
	f := newFixture(t)

	// Create a fake custom binary to probe and register.
	bin := filepath.Join(t.TempDir(), "fake-cli.sh")
	if err := os.WriteFile(bin, []byte("#!/bin/sh\necho fake-cli 9.0.0\n"), 0o755); err != nil {
		t.Fatal(err)
	}

	probe := f.want(200, "POST", "/api/config/probe-binary", `{"binary":"`+bin+`"}`)
	if probe["found"] != true || probe["version"] != "fake-cli 9.0.0" {
		t.Fatalf("probe = %v", probe)
	}
	f.want(400, "POST", "/api/config/probe-binary", `{"binary":"  "}`)

	// Probe a stub agy binary with protocol to verify detected_models and detected_agents are returned.
	agyStub := filepath.Join(t.TempDir(), "fake-agy.sh")
	agyScript := "#!/bin/sh\ncase \"$1\" in\n  --version) echo \"agy 2.0\" ;;\n  models) printf \"gemini-4-neon-high\\tGemini Neon (High)\\n\" ;;\n  agents) printf \"reviewer\\tReviews PRs\\n\" ;;\nesac\n"
	if err := os.WriteFile(agyStub, []byte(agyScript), 0o755); err != nil {
		t.Fatal(err)
	}
	agyProbe := f.want(200, "POST", "/api/config/probe-binary", `{"binary":"`+agyStub+`","id":"agy","protocol":"agy"}`)
	detModels, _ := agyProbe["detected_models"].([]any)
	detAgents, _ := agyProbe["detected_agents"].([]any)
	if len(detModels) != 1 || len(detAgents) != 1 {
		t.Fatalf("agy probe missing discovered models/agents: %v", agyProbe)
	}

	got := f.want(200, "GET", "/api/config", "")
	if got["config"] == nil || got["binaries"] == nil {
		t.Fatalf("GET /api/config = %v", got)
	}

	// Reject path traversal in agent guide.
	badPayload := map[string]any{
		"config": map[string]any{
			"project":   "MyApp",
			"sponsor":   "Alex",
			"issue_key": "APP",
			"agents": []map[string]any{{
				"id":    "planner",
				"cli":   "claude",
				"role":  "Planning",
				"guide": "../escape.md",
			}},
		},
	}
	badRaw, _ := json.Marshal(badPayload)
	f.want(400, "PUT", "/api/config", string(badRaw))

	// Save full config with a custom CLI, shared instructions, and per-agent instructions.
	savePayload := map[string]any{
		"config": map[string]any{
			"project":   "Orbit",
			"sponsor":   "Alex",
			"issue_key": "ORB",
			"statuses":  []string{"Backlog", "Building", "Done"},
			"clis": []map[string]any{{
				"id":         "fakecli",
				"label":      "Fake CLI",
				"binary":     bin,
				"protocol":   "generic",
				"args":       []string{"{{prompt}}"},
				"prompt_via": "arg",
			}},
			"repos": []map[string]any{},
			"agents": []map[string]any{
				{
					"id":       "lead",
					"cli":      "fakecli",
					"role":     "Tech Lead",
					"models":   []string{"default"},
					"can":      []string{"create", "move", "set"},
					"hand_off": "Hand off to @builder.",
				},
				{
					"id":       "builder",
					"cli":      "claude",
					"role":     "Engineer",
					"can":      []string{"move:Building"},
					"hand_off": "Hand off to @lead.",
				},
			},
		},
		"shared_instructions": "# Shared Rules\nAlways write tests.\n",
		"agent_instructions": map[string]string{
			"lead": "# Lead Guide\nBreak stories down clearly.\n",
		},
	}
	saveRaw, _ := json.Marshal(savePayload)
	saved := f.want(200, "PUT", "/api/config", string(saveRaw))
	if saved["config_exists"] != true {
		t.Fatalf("config_exists = %v, want true", saved["config_exists"])
	}
	if saved["shared_instructions"] != "# Shared Rules\nAlways write tests.\n" {
		t.Fatalf("shared_instructions = %q", saved["shared_instructions"])
	}
	instMap := saved["agent_instructions"].(map[string]any)
	if instMap["lead"] != "# Lead Guide\nBreak stories down clearly.\n" {
		t.Fatalf("agent_instructions[lead] = %q", instMap["lead"])
	}

	// Verify live reload updated /api/bootstrap immediately.
	boot := f.want(200, "GET", "/api/bootstrap", "")
	if boot["project"] != "Orbit" {
		t.Fatalf("bootstrap project = %v, want Orbit", boot["project"])
	}
	agentViews := boot["agents"].([]any)
	if len(agentViews) != 2 {
		t.Fatalf("bootstrap agents = %d, want 2", len(agentViews))
	}

	// Verify files were persisted to factory root.
	rawCfg, err := os.ReadFile(filepath.Join(f.srv.root, agents.ConfigFile))
	if err != nil || !strings.Contains(string(rawCfg), `"fakecli"`) || !strings.Contains(string(rawCfg), `"agents/lead.md"`) {
		t.Fatalf("persisted factory.json = %s, err = %v", rawCfg, err)
	}
	rawGuide, err := os.ReadFile(filepath.Join(f.srv.root, "agents", "lead.md"))
	if err != nil || !strings.Contains(string(rawGuide), "Break stories down clearly.") {
		t.Fatalf("persisted guide = %s, err = %v", rawGuide, err)
	}

	bins := f.want(200, "GET", "/api/config/binaries", "")["binaries"].([]any)
	if len(bins) < 4 { // 3 builtins + fakecli
		t.Fatalf("binaries count = %d, want >= 4", len(bins))
	}
}
