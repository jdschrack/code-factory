package agents

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/jdschrack/code-factory/internal/store"
)

func TestShouldAutoResetSession(t *testing.T) {
	cfg := MemoryConfig{CacheTTLSeconds: 300, ResetInputTokens: 40000}
	now := int64(1_700_000_000)

	// Hot session (idle < TTL) must stay alive to preserve prompt cache.
	if shouldAutoResetSession(
		store.Session{SessionID: "s1", UpdatedUnix: now - 120},
		store.Run{InputTokens: 90000}, true, cfg, now,
	) {
		t.Fatal("hot session should not auto-reset")
	}

	// Idle session with small context should stay alive.
	if shouldAutoResetSession(
		store.Session{SessionID: "s1", UpdatedUnix: now - 600},
		store.Run{InputTokens: 12000}, true, cfg, now,
	) {
		t.Fatal("small idle session should not auto-reset")
	}

	// Idle session with expired cache AND large context should auto-reset.
	if !shouldAutoResetSession(
		store.Session{SessionID: "s1", UpdatedUnix: now - 301},
		store.Run{InputTokens: 45000}, true, cfg, now,
	) {
		t.Fatal("expected cold large session to auto-reset")
	}

	// Disabled threshold (< 0) never resets.
	if shouldAutoResetSession(
		store.Session{SessionID: "s1", UpdatedUnix: now - 9999},
		store.Run{InputTokens: 999999}, true, MemoryConfig{CacheTTLSeconds: 300, ResetInputTokens: -1}, now,
	) {
		t.Fatal("disabled auto-reset triggered")
	}
}

func TestRunnerInjectsBriefAndCrossChannelDeltas(t *testing.T) {
	tmp := t.TempDir()
	promptLog := filepath.Join(tmp, "prompts.txt")
	mockBin := filepath.Join(tmp, "mock-claude.sh")
	script := `#!/bin/sh
printf '===PROMPT===\n' >> ` + promptLog + `
printf '%s\n' "$*" >> ` + promptLog + `
echo "$TMPDIR" > ` + filepath.Join(tmp, "tmpdir") + `
printf '{"type":"system","session_id":"sess-warm-1"}\n'
printf '{"type":"result","result":"done","usage":{"input_tokens":50000,"cache_read_input_tokens":0,"output_tokens":200}}\n'
`
	if err := os.WriteFile(mockBin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_CLAUDE_BIN", mockBin)
	t.Setenv("HOME", tmp) // os.UserCacheDir on macOS
	t.Setenv("XDG_CACHE_HOME", filepath.Join(tmp, "cache"))

	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()

	ch1, _ := st.EnsureChannel("ex-1-payments", "feat/payments")
	ch2, _ := st.EnsureChannel("ex-2-auth", "feat/auth")

	// Seed a work state + repo memory before turn 1.
	_, err = st.UpsertWorkState(store.WorkState{
		ChannelID:       ch1.ID,
		IssueKey:        "EX-1",
		Stage:           "In Progress",
		Goal:            "Implement webhook verification",
		LastGateSummary: "PASS api@deadbeef",
	}, "PLANNER", "state_update", 0, 0)
	if err != nil {
		t.Fatal(err)
	}
	m1, err := st.RecordMemory(store.MemoryInput{
		Kind:      "reuse",
		Scope:     "repo:api",
		Title:     "Use shared HMAC verifier",
		Body:      "Call payments.VerifyHMAC()",
		Actor:     "REVIEWER",
		ChannelID: ch2.ID,
	})
	if err != nil {
		t.Fatal(err)
	}

	mgr := NewManager(st, tmp)
	defer mgr.Shutdown()

	// Turn 1 (cold start): should inject WorkState + MEM-1 in Canonical Brief and record injected_memory_ids.
	if _, _, err := mgr.EnqueueHumanMessage(ch1.ID, "@claude start implementing"); err != nil {
		t.Fatal(err)
	}
	waitForRuns(t, st, 1)

	runs, _ := st.RecentRuns(5)
	if len(runs) != 1 || runs[0].InjectedMemoryIDs != m1.ID {
		t.Fatalf("turn 1 runs = %+v, want injected %s", runs, m1.ID)
	}

	// Record a new project-wide ruling in ch2 while claude has a warm session in ch1.
	m2, err := st.RecordMemory(store.MemoryInput{
		Kind:      "ruling",
		Scope:     "project",
		Title:     "Never log raw webhook bodies",
		Body:      "Log payload hash only.",
		Actor:     "REVIEWER",
		ChannelID: ch2.ID,
	})
	if err != nil {
		t.Fatal(err)
	}

	// Turn 2 (warm session): should append m2 at the tail as a cross-channel delta without re-sending the full brief.
	if _, _, err := mgr.EnqueueHumanMessage(ch1.ID, "@claude add logging"); err != nil {
		t.Fatal(err)
	}
	waitForRuns(t, st, 2)

	raw, err := os.ReadFile(promptLog)
	if err != nil {
		t.Fatal(err)
	}
	parts := strings.Split(string(raw), "===PROMPT===\n")
	if len(parts) < 3 {
		t.Fatalf("expected 2 prompts logged, got %d", len(parts)-1)
	}
	turn1, turn2 := parts[1], parts[2]
	if !strings.Contains(turn1, "Current canonical work state:") || !strings.Contains(turn1, m1.ID) {
		t.Fatalf("turn 1 missing canonical brief:\n%s", turn1)
	}
	if strings.Contains(turn2, "Current canonical work state:") {
		t.Fatalf("warm turn 2 should not re-inject full brief:\n%s", turn2)
	}
	if !strings.Contains(turn2, "New cross-channel memories recorded since your last turn:") || !strings.Contains(turn2, m2.ID) {
		t.Fatalf("warm turn 2 missing cross-channel delta %s:\n%s", m2.ID, turn2)
	}
	// Turn 3 (warm session): a changed work state is re-sent.
	if _, err := st.UpsertWorkState(store.WorkState{ChannelID: ch1.ID, OpenFindings: []string{"hook.go:7 - no replay check"}}, "REVIEWER", "state_update", 0, 0); err != nil {
		t.Fatal(err)
	}
	if _, _, err := mgr.EnqueueHumanMessage(ch1.ID, "@claude fix it"); err != nil {
		t.Fatal(err)
	}
	waitForRuns(t, st, 3)
	raw, err = os.ReadFile(promptLog)
	if err != nil {
		t.Fatal(err)
	}
	if turn3 := strings.Split(string(raw), "===PROMPT===\n")[3]; !strings.Contains(turn3, "hook.go:7 - no replay check") {
		t.Fatalf("warm turn 3 missing changed work state:\n%s", turn3)
	}
	// Verify cross-channel delta appears AFTER unread messages (preserving cached prefix).
	msgIdx := strings.Index(turn2, "Recent unread channel messages:")
	deltaIdx := strings.Index(turn2, "New cross-channel memories recorded since your last turn:")
	if deltaIdx < msgIdx {
		t.Fatalf("cross-channel delta should appear after unread messages (msgIdx=%d deltaIdx=%d)", msgIdx, deltaIdx)
	}

	// The agent got a per-channel TMPDIR, and removing it takes its contents along.
	got, err := os.ReadFile(filepath.Join(tmp, "tmpdir"))
	if err != nil {
		t.Fatal(err)
	}
	dir := strings.TrimSpace(string(got))
	if !strings.HasPrefix(dir, tmp) {
		t.Fatalf("TMPDIR = %q", dir)
	}
	if err := os.WriteFile(filepath.Join(dir, "left.log"), nil, 0o600); err != nil {
		t.Fatal(err)
	}
	if err := mgr.RemoveTempDir(ch1.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Fatalf("temp dir still there: %v", err)
	}
}

func waitForRuns(t *testing.T, st *store.Store, want int) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		runs, err := st.RecentRuns(20)
		if err == nil {
			done := 0
			for _, r := range runs {
				if r.Status == "done" {
					done++
				}
			}
			if done >= want {
				return
			}
		}
		time.Sleep(25 * time.Millisecond)
	}
	t.Fatalf("timed out waiting for %d completed runs", want)
}
