package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

func TestLeanGateFailureIsOffloadedAndCounted(t *testing.T) {
	t.Setenv(agents.ModeEnv, agents.ModeLean)
	prev := agents.Repos
	agents.Repos = []agents.Repo{{Slot: "api", Gates: "seq 1 200; echo 'error: boom'; test -f ok"}}
	defer func() { agents.Repos = prev }()

	root := t.TempDir()
	dir := filepath.Join(root, "worktrees", "feat", "api")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	env := []string{"GIT_AUTHOR_NAME=t", "GIT_AUTHOR_EMAIL=t@example.com", "GIT_COMMITTER_NAME=t", "GIT_COMMITTER_EMAIL=t@example.com"}
	for _, args := range [][]string{{"init", "-q", "-b", "main"}, {"commit", "-q", "--allow-empty", "-m", "base"}} {
		if _, err := git(dir, env, args...); err != nil {
			t.Fatalf("git %v: %v", args, err)
		}
	}
	// An unchanged tree is skipped, so change it.
	if err := os.WriteFile(filepath.Join(dir, "new.txt"), []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	db := filepath.Join(root, "f.db")
	st, err := store.Open(db)
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	ch, _ := st.EnsureChannel("ex-1-x", "feat")
	run, _ := st.CreateRun(ch.ID, "builder", 0, 0)
	if err := st.SetRunMetrics(run, store.RunMetrics{Arm: "lean-memory", Turns: 3}); err != nil {
		t.Fatal(err)
	}
	_ = st.SetRunTokens(run, 1000, 600, 50)
	_ = st.UpdateRun(run, "done", "", "")

	var out strings.Builder
	if err := runGates([]string{"feat"}, root, db, &out); err == nil || err.Error() != "gates failed" {
		t.Fatalf("failing gates = %v", err)
	}
	if got := out.String(); !strings.Contains(got, "201: error: boom") || !strings.Contains(got, "artifact_id MEM-") || strings.Contains(got, "\n150\n") {
		t.Fatalf("lean failure output:\n%q", got)
	}
	if err := os.WriteFile(filepath.Join(dir, "ok"), nil, 0o644); err != nil {
		t.Fatal(err)
	}
	if err := runGates([]string{"feat"}, root, db, &out); err != nil {
		t.Fatal(err)
	}
	rows, err := st.Metrics("Done")
	if err != nil || len(rows) != 1 {
		t.Fatalf("metrics = %+v, %v", rows, err)
	}
	if m := rows[0]; m.Issue != "EX-1" || m.Uncached != 400 || m.Turns != 3 || !m.GatePass || m.FirstTryPass || m.GateRetries != 1 {
		t.Fatalf("metrics = %+v", m)
	}
	var card strings.Builder
	if err := runMetrics([]string{"--summary", db}, db, &card); err != nil || !strings.Contains(card.String(), "| Total LLM Turns | - | - | 3 | - |") {
		t.Fatalf("scorecard = %v\n%s", err, card.String())
	}
}
