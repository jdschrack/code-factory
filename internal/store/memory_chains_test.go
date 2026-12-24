package store

import (
	"errors"
	"strings"
	"testing"
	"time"
)

func TestDualPlaneSemanticVectorAndObservableConsistency(t *testing.T) {
	st := openTestStore(t)

	// Record with eventual consistency: canonical object commits before search projections catch up.
	m1, err := st.RecordMemory(MemoryInput{
		Kind:      "reuse",
		Scope:     "repo:api",
		Title:     "Shared HMAC signature verifier",
		Body:      "Call payments.VerifyHmacWebhook() on incoming webhook callbacks.",
		Actor:     "BUILDER",
		WriteMode: "eventual",
	})
	if err != nil {
		t.Fatalf("record eventual: %v", err)
	}
	lag, err := st.ProjectionLag()
	if err != nil {
		t.Fatal(err)
	}
	if lag.FTSLag == 0 || lag.VectorLag == 0 {
		t.Fatalf("expected non-zero lag before ProjectPending, got %+v", lag)
	}

	// Catch up projections asynchronously.
	n, err := st.ProjectPending(50)
	if err != nil || n != 1 {
		t.Fatalf("ProjectPending got %d err=%v", n, err)
	}
	lag, _ = st.ProjectionLag()
	if lag.FTSLag != 0 || lag.VectorLag != 0 {
		t.Fatalf("expected zero lag after ProjectPending, got %+v", lag)
	}

	// FTS5 Porter stemming + camelCase splitting matches "verifying hmac" on VerifyHmacWebhook.
	stemHits, err := st.QueryMemories(MemoryQuery{Query: "verifying hmac"})
	if err != nil || len(stemHits) != 1 || stemHits[0].ID != m1.ID {
		t.Fatalf("expected %s via FTS5 porter+camelCase, got %+v err=%v", m1.ID, stemHits, err)
	}

	// Build a multi-topic corpus so Truncated SVD (LSA) learns latent topics from corpus statistics.
	m2, err := st.RecordMemory(MemoryInput{
		Kind:  "ruling",
		Scope: "repo:api",
		Title: "Webhook digest validation and replay window",
		Body:  "Validate webhook callback digest timestamps and reject replayed nonces.",
		Actor: "REVIEWER",
	})
	if err != nil {
		t.Fatal(err)
	}
	_, _ = st.RecordMemory(MemoryInput{
		Kind:  "pitfall",
		Scope: "repo:api",
		Title: "Webhook retry backoff",
		Body:  "Webhook callback deliveries use exponential backoff on 5xx responses.",
		Actor: "BUILDER",
	})
	mCSS, _ := st.RecordMemory(MemoryInput{
		Kind:  "ruling",
		Scope: "repo:ui",
		Title: "Dark theme contrast tokens",
		Body:  "Use surface-elevated and text-primary CSS custom properties across views.",
		Actor: "PLANNER",
	})
	mSQL, _ := st.RecordMemory(MemoryInput{
		Kind:  "decision",
		Scope: "project",
		Title: "SQLite WAL busy timeout",
		Body:  "Configure _journal_mode=WAL and _busy_timeout=5000 on SQLite connections.",
		Actor: "PLANNER",
	})

	model, err := st.loadCachedVectorModel()
	if err != nil || model == nil || model.Model != VectorModelLSA {
		t.Fatalf("expected persisted LSA model %s, got %+v err=%v", VectorModelLSA, model, err)
	}

	// Query "signature validation": neither m1 nor m2 contains both words (FTS5 AND returns 0),
	// so corpus-trained TF-IDF + LSA connects them via the shared webhook latent topic without hitting CSS or SQLite.
	hits, err := st.QueryMemories(MemoryQuery{Query: "signature validation"})
	if err != nil {
		t.Fatalf("semantic query: %v", err)
	}
	if len(hits) < 2 {
		t.Fatalf("expected LSA vector hits for 'signature validation', got %+v", hits)
	}
	found := map[string]bool{}
	for _, h := range hits {
		found[h.ID] = true
		if h.Trace == nil || h.Trace.Plane != "vector" {
			t.Fatalf("expected vector retrieval trace for %s, got %+v", h.ID, h.Trace)
		}
		if h.Policy == nil || !h.Policy.Allowed {
			t.Fatalf("expected allowed policy decision for %s, got %+v", h.ID, h.Policy)
		}
	}
	if !found[m1.ID] || !found[m2.ID] {
		t.Fatalf("expected %s and %s in LSA results, got %+v", m1.ID, m2.ID, found)
	}
	if found[mCSS.ID] || found[mSQL.ID] {
		t.Fatalf("orthogonal CSS/SQLite memories should not bleed into 'signature validation': %+v", found)
	}
}

func TestTemporalVersioningCompressDecayGrantsAndEventReplay(t *testing.T) {
	st := openTestStore(t)
	ch, _ := st.EnsureChannel("ex-7-auth", "feat/auth")

	// 1. In-place versioning + temporal as-of hydration.
	m1, err := st.RecordMemory(MemoryInput{
		Kind:      "decision",
		Scope:     "repo:api",
		Title:     "Token TTL policy",
		Body:      "Access tokens expire in 15 minutes.",
		Actor:     "PLANNER",
		ChannelID: ch.ID,
	})
	if err != nil {
		t.Fatal(err)
	}
	t1 := m1.ValidFromUnix
	// Backdate v1 slightly so t1 < t2 deterministically without sleeping.
	if _, err := st.db.Exec(`UPDATE memory_versions SET valid_from_unix = ? WHERE object_id = ? AND version = 1`, t1-10, m1.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := st.db.Exec(`UPDATE memory_objects SET valid_from_unix = ? WHERE id = ?`, t1-10, m1.ID); err != nil {
		t.Fatal(err)
	}
	updated, err := st.UpdateMemory(m1.ID, MemoryInput{
		Body:  "Access tokens expire in 5 minutes with DPoP binding.",
		Actor: "PLANNER",
	}, "tightened TTL")
	if err != nil {
		t.Fatalf("update memory: %v", err)
	}
	if updated.Version != 2 || len(updated.Versions) != 2 {
		t.Fatalf("expected v2 with 2 versions, got %+v", updated)
	}
	// Historical as-of query at t1-5 hydrates v1; current query hydrates v2.
	past, err := st.GetMemoryAt(m1.ID, "PLANNER", false, t1-5)
	if err != nil {
		t.Fatalf("GetMemoryAt past: %v", err)
	}
	if past.Version != 1 || !strings.Contains(past.Body, "15 minutes") {
		t.Fatalf("expected v1 at t1-5, got v%d %q", past.Version, past.Body)
	}
	nowEv, err := st.GetMemoryAt(m1.ID, "PLANNER", false, time.Now().Unix()+1)
	if err != nil || nowEv.Version != 2 || !strings.Contains(nowEv.Body, "5 minutes") {
		t.Fatalf("expected v2 now, got %+v err=%v", nowEv, err)
	}

	// 2. Collaboration chain: restricted visibility + explicit GrantAccess / RevokeGrant.
	priv, err := st.RecordMemory(MemoryInput{
		Kind:       "pitfall",
		Scope:      "repo:api",
		Title:      "Security audit checklist",
		Body:       "Check constant-time comparison on nonce lookup.",
		Actor:      "REVIEWER",
		Owner:      "REVIEWER",
		Visibility: "restricted",
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := st.GetMemoryAt(priv.ID, "BUILDER", false, 0); !errors.Is(err, ErrAccessDenied) {
		t.Fatalf("expected ErrAccessDenied for BUILDER on restricted object, got %v", err)
	}
	grant, err := st.GrantAccess(GrantInput{
		TargetType: "object",
		TargetID:   priv.ID,
		Grantee:    "agent:builder",
		Permission: "read",
		GrantedBy:  "REVIEWER",
		Reason:     "fixing audit finding",
	})
	if err != nil {
		t.Fatalf("GrantAccess: %v", err)
	}
	allowed, err := st.GetMemoryAt(priv.ID, "BUILDER", false, 0)
	if err != nil || allowed.Policy == nil || allowed.Policy.GrantID != grant.ID {
		t.Fatalf("expected BUILDER access via %s, got %+v err=%v", grant.ID, allowed, err)
	}
	if err := st.RevokeGrant(grant.ID, "REVIEWER", "done"); err != nil {
		t.Fatalf("RevokeGrant: %v", err)
	}
	if _, err := st.GetMemoryAt(priv.ID, "BUILDER", false, 0); !errors.Is(err, ErrAccessDenied) {
		t.Fatalf("expected ErrAccessDenied after revoke, got %v", err)
	}

	// 3. Memory lifecycle: CompressMemories merges 2 active entries with derived_from edges & archives sources.
	c1, _ := st.RecordMemory(MemoryInput{Kind: "pitfall", Scope: "repo:api", Title: "Flaky test port 1", Body: "Use port 0 in http tests", Actor: "BUILDER"})
	c2, _ := st.RecordMemory(MemoryInput{Kind: "pitfall", Scope: "repo:api", Title: "Flaky test port 2", Body: "Never hardcode :8080 in tests", Actor: "BUILDER"})
	merged, err := st.CompressMemories([]string{c1.ID, c2.ID}, MemoryInput{
		Title: "Always bind ephemeral port 0 in tests",
		Body:  "Bind 127.0.0.1:0 instead of hardcoded ports in API tests.",
		Actor: "PLANNER",
	}, "deduplicated port pitfalls")
	if err != nil {
		t.Fatalf("CompressMemories: %v", err)
	}
	if len(merged.Relations) != 2 {
		t.Fatalf("expected 2 derived_from edges on compressed memory, got %+v", merged.Relations)
	}
	if oldC1, err := st.GetMemory(c1.ID, false); err != nil || oldC1.Status != "archived" {
		t.Fatalf("expected %s archived after compress, got %+v err=%v", c1.ID, oldC1, err)
	}

	// 4. DecayMemories archives stale unreinforced non-ruling entries, preserving rulings.
	staleNote, _ := st.RecordMemory(MemoryInput{Kind: "pitfall", Scope: "repo:api", Title: "Old workaround", Body: "Temporary hack", Actor: "BUILDER"})
	ruling, _ := st.RecordMemory(MemoryInput{Kind: "ruling", Scope: "project", Title: "Durable ruling", Body: "Never skip TLS", Actor: "PLANNER"})
	oldTS := time.Now().Unix() - 45*86400
	_, _ = st.db.Exec(`UPDATE memory_objects SET updated_unix = ? WHERE id IN (?, ?)`, oldTS, staleNote.ID, ruling.ID)
	decayed, err := st.DecayMemories(30, "SYSTEM")
	if err != nil || len(decayed) != 1 || decayed[0] != staleNote.ID {
		t.Fatalf("expected only %s decayed (ruling immune), got %v err=%v", staleNote.ID, decayed, err)
	}

	// 5. Runtime events + typed artifact materialization.
	if _, err := st.RecordRuntimeEvent(MemoryEvent{EventType: "tool_result", Actor: "BUILDER", ChannelID: ch.ID, PayloadJSON: `{"tool":"go test","ok":true}`}); err != nil {
		t.Fatal(err)
	}
	art, err := st.RecordArtifact(MemoryInput{Kind: "gate_log", Scope: "repo:api", Title: "PASS api@deadbeef", Body: "go test -race passed", Actor: "SYSTEM", ChannelID: ch.ID}, m1.ID, "applies_to")
	if err != nil || art.ObjType != "artifact" {
		t.Fatalf("RecordArtifact: %+v err=%v", art, err)
	}

	// 6. True full event-replay reconciliation: RebuildCanonicalFromEvents rebuilds everything from memory_events.
	replayed, active, err := st.RebuildCanonicalFromEvents()
	if err != nil || replayed == 0 || active == 0 {
		t.Fatalf("RebuildCanonicalFromEvents: replayed=%d active=%d err=%v", replayed, active, err)
	}
	// Verify v2 version, compressed derived_from relation, artifact, and revoked grant all survived replay!
	afterM1, err := st.GetMemory(m1.ID, true)
	if err != nil || afterM1.Version != 2 || len(afterM1.Versions) != 2 {
		t.Fatalf("after replay %s expected v2 with 2 versions, got %+v err=%v", m1.ID, afterM1, err)
	}
	if _, err := st.GetMemoryAt(priv.ID, "BUILDER", false, 0); !errors.Is(err, ErrAccessDenied) {
		t.Fatalf("after replay revoked grant must still deny BUILDER, got %v", err)
	}
	if afterMerged, err := st.GetMemory(merged.ID, false); err != nil || len(afterMerged.Relations) != 2 {
		t.Fatalf("after replay compressed %s expected 2 relations, got %+v err=%v", merged.ID, afterMerged, err)
	}
}
