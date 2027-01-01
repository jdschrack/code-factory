package agents

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jdschrack/code-factory/internal/store"
)

func TestTurnAndToolTelemetry(t *testing.T) {
	var p parseAccumulator
	for _, line := range []string{
		`{"type":"assistant","message":{"id":"a","usage":{"input_tokens":10,"cache_creation_input_tokens":90},"content":[{"type":"text","text":"x"}]}}`,
		`{"type":"assistant","message":{"id":"a","content":[{"type":"tool_use","name":"Bash","input":{"command":"factory memory query auth"}}]}}`,
		`{"type":"assistant","message":{"id":"b","content":[{"type":"tool_use","name":"mcp__factory-design__design_get"}]}}`,
		`{"type":"result","result":"ok","usage":{"input_tokens":10,"cache_creation_input_tokens":90,"output_tokens":5}}`,
	} {
		p.consume("claude", line)
	}
	want := tokenUsage{input: 100, cacheWrite: 90, output: 5, turns: 2, memoryOnly: 1, firstTurn: 100, memoryCalls: 1, designCalls: 1}
	if p.tokens != want {
		t.Fatalf("tokens = %+v, want %+v", p.tokens, want)
	}
}

// Off sends nothing from memory; lean starts a handed-off agent fresh from a checkpoint.
func TestMemoryModes(t *testing.T) {
	tmp := t.TempDir()
	promptLog := filepath.Join(tmp, "prompts.txt")
	mockBin := filepath.Join(tmp, "mock-claude.sh")
	script := `#!/bin/sh
printf '===PROMPT===\n%s\n' "$*" >> ` + promptLog + `
printf '{"type":"system","session_id":"warm"}\n'
printf '{"type":"result","result":"done"}\n'
`
	if err := os.WriteFile(mockBin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_CLAUDE_BIN", mockBin)
	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	ch, _ := st.EnsureChannel("ex-1-x", "")
	if _, err := st.UpsertWorkState(store.WorkState{ChannelID: ch.ID, Goal: "verify webhooks"}, "PLANNER", "state_update", 0, 0); err != nil {
		t.Fatal(err)
	}
	mgr := NewManager(st, tmp)
	defer mgr.Shutdown()
	lastPrompt := func() string {
		raw, err := os.ReadFile(promptLog)
		if err != nil {
			t.Fatal(err)
		}
		parts := strings.Split(string(raw), "===PROMPT===\n")
		return parts[len(parts)-1]
	}
	id := AgentID("claude")

	t.Setenv(ModeEnv, ModeOff)
	msg, _ := st.PostMessage(ch.ID, "YOU", "@claude go", 0, 0)
	mgr.executeTask(id, wakeTask{ChannelID: ch.ID, TriggerMsgID: msg.ID})
	if got := lastPrompt(); strings.Contains(got, "verify webhooks") || strings.Contains(got, "factory memory") {
		t.Fatalf("control arm prompt mentions memory:\n%s", got)
	}

	t.Setenv(ModeEnv, ModeLean)
	_, _ = st.PostMessage(ch.ID, "OTHER", "chatter for nobody", 1, 0)
	msg, _ = st.PostMessage(ch.ID, "OTHER", "@claude your turn", 1, 0)
	mgr.executeTask(id, wakeTask{ChannelID: ch.ID, TriggerMsgID: msg.ID, Hop: 1})
	got := lastPrompt()
	if strings.Contains(got, "--resume") || strings.Contains(got, "chatter for nobody") ||
		!strings.Contains(got, "hand-off checkpoint") || !strings.Contains(got, "verify webhooks") || !strings.Contains(got, "your turn") {
		t.Fatalf("lean hand-off prompt:\n%s", got)
	}
}
