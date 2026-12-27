package store

import (
	"bytes"
	"errors"
	"path/filepath"
	"strings"
	"testing"
)

func openTestStore(t *testing.T) *Store {
	t.Helper()
	st, err := Open(filepath.Join(t.TempDir(), "factory.db"))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	t.Cleanup(func() { _ = st.Close() })
	return st
}

func TestMemoryRecordQuerySupersedeLifecycleAndRebuild(t *testing.T) {
	st := openTestStore(t)
	ch, err := st.EnsureChannel("ex-12-auth", "feat/auth")
	if err != nil {
		t.Fatalf("ensure channel: %v", err)
	}
	msg, err := st.PostMessage(ch.ID, "REVIEWER", "Use RequireDPoP helper", 0, 0)
	if err != nil {
		t.Fatalf("post message: %v", err)
	}

	m1, err := st.RecordMemory(MemoryInput{
		Kind:       "reuse",
		Scope:      "repo:api",
		PathPrefix: "internal/auth/",
		Title:      "Reuse RequireDPoP middleware",
		Body:       "Always call auth.RequireDPoP() instead of rolling custom token checks.",
		Actor:      "REVIEWER",
		ChannelID:  ch.ID,
		MessageID:  msg.ID,
		IssueKey:   "EX-12",
		CommitSHA:  "abc12345def",
	})
	if err != nil {
		t.Fatalf("record memory: %v", err)
	}
	if m1.ID != "MEM-1" || m1.Status != "active" || m1.Provenance.ChannelName != "ex-12-auth" || m1.Provenance.MessageID != msg.ID {
		t.Fatalf("unexpected m1: %+v", m1)
	}

	// Strict visibility: FTS5 query immediately finds m1 (including punctuation/hyphens).
	hits, err := st.QueryMemories(MemoryQuery{Query: "RequireDPoP auth-middleware"})
	if err != nil {
		t.Fatalf("query fts: %v", err)
	}
	// Single matching term query should find MEM-1.
	hits, err = st.QueryMemories(MemoryQuery{Query: "RequireDPoP"})
	if err != nil {
		t.Fatalf("query fts: %v", err)
	}
	if len(hits) != 1 || hits[0].ID != "MEM-1" {
		t.Fatalf("expected MEM-1 from FTS5, got %+v", hits)
	}

	// Superseding removes MEM-1 from FTS5 and returns only MEM-2 on default queries.
	m2, err := st.SupersedeMemory(m1.ID, MemoryInput{
		Title: "Reuse RequireDPoP v2 middleware",
		Body:  "Call auth.RequireDPoPv2() which enforces jti replay cache.",
		Actor: "BUILDER",
	}, "v2 replaced v1 in EX-14")
	if err != nil {
		t.Fatalf("supersede: %v", err)
	}
	if m2.ID != "MEM-2" || len(m2.Supersedes) != 1 || m2.Supersedes[0] != "MEM-1" {
		t.Fatalf("unexpected m2: %+v", m2)
	}
	hits, err = st.QueryMemories(MemoryQuery{Query: "RequireDPoP"})
	if err != nil {
		t.Fatalf("query after supersede: %v", err)
	}
	if len(hits) != 1 || hits[0].ID != "MEM-2" {
		t.Fatalf("expected only MEM-2 active, got %+v", hits)
	}

	// Historical lookup still preserves MEM-1 with SupersededBy pointer.
	old, err := st.GetMemory("MEM-1", true)
	if err != nil {
		t.Fatalf("get old memory: %v", err)
	}
	if old.Status != "superseded" || old.SupersededBy != "MEM-2" || len(old.Versions) != 1 {
		t.Fatalf("unexpected old memory: %+v", old)
	}

	// Reinforce bumps counter; quarantine immediately hides from FTS5.
	reinf, err := st.SetMemoryLifecycle("MEM-2", "reinforce", "REVIEWER", "verified")
	if err != nil || reinf.ReinforceCount != 1 {
		t.Fatalf("reinforce failed: %+v, err=%v", reinf, err)
	}
	if _, err := st.SetMemoryLifecycle("MEM-2", "quarantine", "Sam", "inaccurate"); err != nil {
		t.Fatalf("quarantine: %v", err)
	}
	hits, err = st.QueryMemories(MemoryQuery{Query: "RequireDPoPv2"})
	if err != nil || len(hits) != 0 {
		t.Fatalf("quarantined memory must not appear in FTS5, got %+v err=%v", hits, err)
	}

	// Reactivate + RebuildMemoryIndex restores FTS5 cleanly.
	if _, err := st.SetMemoryLifecycle("MEM-2", "activate", "Sam", "restored"); err != nil {
		t.Fatalf("activate: %v", err)
	}
	if _, err := st.db.Exec(`DELETE FROM memory_fts`); err != nil {
		t.Fatalf("wipe fts: %v", err)
	}
	n, err := st.RebuildMemoryIndex()
	if err != nil || n != 1 {
		t.Fatalf("rebuild expected 1 active row, got %d err=%v", n, err)
	}
	hits, err = st.QueryMemories(MemoryQuery{Query: "RequireDPoPv2"})
	if err != nil || len(hits) != 1 || hits[0].ID != "MEM-2" {
		t.Fatalf("expected MEM-2 after rebuild, got %+v err=%v", hits, err)
	}
}

func TestWorkStateBriefSelectionAndCrossChannelDeltas(t *testing.T) {
	st := openTestStore(t)
	ch1, _ := st.EnsureChannel("ex-1-payments", "feat/payments")
	ch2, _ := st.EnsureChannel("ex-2-auth", "feat/auth")

	// Partial work state updates preserve earlier fields.
	ws, err := st.UpsertWorkState(WorkState{
		ChannelID:     ch1.ID,
		IssueKey:      "EX-1",
		Branch:        "feat/payments",
		Stage:         "In Progress",
		Goal:          "Add idempotent payment webhook",
		OpenFindings:  []string{"missing signature check"},
		DecisionsMade: []string{"use HMAC-SHA256"},
	}, "PLANNER", "state_update", 0, 0)
	if err != nil {
		t.Fatalf("upsert work state: %v", err)
	}
	ws, err = st.UpsertWorkState(WorkState{
		ChannelID:       ch1.ID,
		LastGateSummary: "PASS api tree deadbeef",
	}, "SYSTEM", "gate", 0, 0)
	if err != nil {
		t.Fatalf("update gate on work state: %v", err)
	}
	if ws.Goal != "Add idempotent payment webhook" || ws.LastGateSummary != "PASS api tree deadbeef" || len(ws.OpenFindings) != 1 {
		t.Fatalf("partial upsert dropped fields: %+v", ws)
	}

	// Record memories across scopes and paths.
	_, err = st.RecordMemory(MemoryInput{
		Kind:      "ruling",
		Scope:     "project",
		Title:     "Never log raw tokens",
		Body:      "Use opaque request_id in logs.",
		Actor:     "REVIEWER",
		ChannelID: ch2.ID,
		IssueKey:  "EX-2",
	})
	if err != nil {
		t.Fatalf("record project memory: %v", err)
	}
	_, err = st.RecordMemory(MemoryInput{
		Kind:       "reuse",
		Scope:      "repo:api",
		PathPrefix: "internal/payments/",
		Title:      "Use payments.VerifySignature",
		Body:       "Shared HMAC verifier in internal/payments/sig.go",
		Actor:      "BUILDER",
		ChannelID:  ch1.ID,
	})
	if err != nil {
		t.Fatalf("record path memory: %v", err)
	}
	_, err = st.RecordMemory(MemoryInput{
		Kind:      "pitfall",
		Scope:     "repo:other",
		Title:     "Unrelated repo pitfall",
		Body:      "Should not appear for api-only brief.",
		Actor:     "BUILDER",
		ChannelID: ch2.ID,
	})
	if err != nil {
		t.Fatalf("record unrelated memory: %v", err)
	}

	brief, err := st.SelectBrief(BriefOptions{
		ChannelID:    ch1.ID,
		ChannelName:  ch1.Name,
		IssueKey:     "EX-1",
		RepoSlots:    []string{"api"},
		ChangedPaths: []string{"internal/payments/webhook.go"},
		RoleKinds:    []string{"reuse", "ruling"},
		MaxItems:     5,
		MaxChars:     4000,
	})
	if err != nil {
		t.Fatalf("select brief: %v", err)
	}
	if brief.WorkState == nil || brief.WorkState.IssueKey != "EX-1" {
		t.Fatalf("expected work state in brief: %+v", brief.WorkState)
	}
	if len(brief.Memories) != 2 {
		t.Fatalf("expected 2 scoped memories (excluding repo:other), got %d: %+v", len(brief.Memories), brief.Memories)
	}
	if !strings.Contains(brief.Memories[0].Title, "VerifySignature") {
		t.Fatalf("expected path-matched repo memory ranked first, got %q", brief.Memories[0].Title)
	}

	// Cross-channel delta from ch2 shows up for ch1 when watermark < ch2's event.
	deltas, latest, err := st.ListMemoryDeltasSince(0, []string{"project", "repo:api"}, ch1.ID, 5)
	if err != nil {
		t.Fatalf("list deltas: %v", err)
	}
	if len(deltas) != 1 || deltas[0].Scope != "project" || latest <= 0 {
		t.Fatalf("expected 1 cross-channel delta from ch2, got %+v latest=%d", deltas, latest)
	}

	// Export and idempotent import into a fresh store.
	var buf bytes.Buffer
	exported, err := st.ExportMemories(&buf)
	if err != nil || exported != 3 {
		t.Fatalf("export got %d err=%v", exported, err)
	}
	st2 := openTestStore(t)
	n1, err := st2.ImportMemories(bytes.NewReader(buf.Bytes()), "Sam")
	if err != nil || n1 != 3 {
		t.Fatalf("import 1 got %d err=%v", n1, err)
	}
	n2, err := st2.ImportMemories(bytes.NewReader(buf.Bytes()), "Sam")
	if err != nil || n2 != 0 {
		t.Fatalf("idempotent import 2 expected 0, got %d err=%v", n2, err)
	}
}

func TestPurgeMemoryIsPermanent(t *testing.T) {
	st := openTestStore(t)
	in := MemoryInput{Kind: "pitfall", Scope: "project", Title: "Gone", Body: "remove-me", Actor: "SYSTEM"}
	first, err := st.RecordMemory(in)
	if err != nil {
		t.Fatal(err)
	}
	if err := st.PurgeMemory(first.ID, "SYSTEM", "cleanup"); err != nil {
		t.Fatal(err)
	}
	in.Title, in.Body = "Kept", "keep-me"
	second, err := st.RecordMemory(in)
	if err != nil || second.ID == first.ID {
		t.Fatalf("purged ID reused: %s err=%v", second.ID, err)
	}
	if _, _, err := st.RebuildCanonicalFromEvents(); err != nil {
		t.Fatal(err)
	}
	if _, err := st.GetMemory(first.ID, true); !errors.Is(err, ErrNoMemory) {
		t.Fatalf("purged memory came back on replay: %v", err)
	}
	in.Body = "Patient SSN 123-45-6789"
	if _, err := st.RecordMemory(in); !errors.Is(err, ErrSensitiveData) {
		t.Fatalf("expected ErrSensitiveData, got %v", err)
	}
}
