package main

import (
	"path/filepath"
	"strings"
	"testing"

	"github.com/jdschrack/code-factory/internal/store"
)

func TestMemoryCLIAndGovernance(t *testing.T) {
	db := filepath.Join(t.TempDir(), "factory.db")
	st, err := store.Open(db)
	if err != nil {
		t.Fatal(err)
	}
	ch, err := st.EnsureChannel("ex-1-auth", "feat/auth")
	if err != nil {
		t.Fatal(err)
	}
	_ = st.Close()

	mem := func(agent string, args ...string) (string, error) {
		t.Setenv("FACTORY_AGENT", agent)
		t.Setenv("FACTORY_CHANNEL", ch.Name)
		var out strings.Builder
		err := runMemory(append(args[:1:1], append([]string{"--db", db}, args[1:]...)...), db, &out)
		return out.String(), err
	}

	// Builder (claude) may record repo-scoped memories, but may not record project-wide rulings.
	if _, err := mem("claude", "record", "--kind", "ruling", "--scope", "project", "--title", "Global rule", "body"); err == nil || !strings.Contains(err.Error(), "may not run memory record") {
		t.Fatalf("expected claude project record denied, got err=%v", err)
	}
	out, err := mem("claude", "record", "--kind", "reuse", "--scope", "repo:api", "--path", "internal/auth/", "--title", "Reuse VerifyJWT", "Call auth.VerifyJWT() everywhere.")
	if err != nil || !strings.Contains(out, "MEM-1 recorded") {
		t.Fatalf("claude repo record failed: %q err=%v", out, err)
	}

	// Planner (agy, has create) may record project-wide rulings.
	out, err = mem("agy", "record", "--kind", "ruling", "--scope", "project", "--title", "Never log tokens", "Use request_id instead.")
	if err != nil || !strings.Contains(out, "MEM-2 recorded") {
		t.Fatalf("agy project record failed: %q err=%v", out, err)
	}

	// Builder may supersede its own memory (MEM-1), but not planner's (MEM-2).
	if _, err := mem("claude", "supersede", "MEM-2", "--reason", "test", "override"); err == nil {
		t.Fatal("claude superseded another agent's memory without permission")
	}
	out, err = mem("claude", "supersede", "MEM-1", "--reason", "v2 helper", "Call auth.VerifyJWTv2().")
	if err != nil || !strings.Contains(out, "MEM-3 supersedes MEM-1") {
		t.Fatalf("claude self-supersede failed: %q err=%v", out, err)
	}

	// Builder may reinforce, but may not quarantine.
	if out, err := mem("claude", "lifecycle", "MEM-2", "reinforce"); err != nil || !strings.Contains(out, "reinforced=1") {
		t.Fatalf("reinforce failed: %q err=%v", out, err)
	}
	if _, err := mem("claude", "lifecycle", "MEM-2", "quarantine"); err == nil {
		t.Fatal("claude quarantined a memory without permission")
	}

	// Sponsor may quarantine, rebuild, export, and import.
	if out, err := mem("", "lifecycle", "MEM-2", "quarantine", "--reason", "outdated"); err != nil || !strings.Contains(out, "status=quarantined") {
		t.Fatalf("sponsor quarantine failed: %q err=%v", out, err)
	}
	out, err = mem("claude", "query", "VerifyJWTv2")
	if err != nil || !strings.Contains(out, "MEM-3") || strings.Contains(out, "MEM-1") {
		t.Fatalf("query unexpected output: %q err=%v", out, err)
	}

	// Work state update & read via CLI.
	if _, err := mem("claude", "state", "--goal", "Ship JWT v2", "--add-finding", "missing unit test"); err != nil {
		t.Fatalf("state update: %v", err)
	}
	out, err = mem("claude", "state")
	if err != nil || !strings.Contains(out, "Ship JWT v2") || !strings.Contains(out, "missing unit test") {
		t.Fatalf("state show unexpected: %q err=%v", out, err)
	}

	// Rebuild (index & canonical replay) + export/import round-trip.
	if out, err := mem("", "rebuild"); err != nil || !strings.Contains(out, "1 active entries") {
		t.Fatalf("rebuild unexpected: %q err=%v", out, err)
	}
	if out, err := mem("", "rebuild", "--canonical"); err != nil || !strings.Contains(out, "replayed") {
		t.Fatalf("canonical rebuild unexpected: %q err=%v", out, err)
	}

	// Update in-place (v2), share restricted memory via grant, compress, and check status.
	if out, err := mem("claude", "update", "--reason", "clarify", "MEM-3", "Call auth.VerifyJWTv2() with clock skew tolerance."); err != nil || !strings.Contains(out, "updated to v2") {
		t.Fatalf("update failed: %q err=%v", out, err)
	}
	if out, err := mem("agy", "record", "--kind", "pitfall", "--scope", "repo:api", "--visibility", "restricted", "--title", "Restricted note", "Internal audit detail."); err != nil || !strings.Contains(out, "MEM-4 recorded") {
		t.Fatalf("restricted record failed: %q err=%v", out, err)
	}
	if _, err := mem("claude", "show", "MEM-4"); err == nil {
		t.Fatal("claude read restricted MEM-4 without a grant")
	}
	if out, err := mem("agy", "share", "--grantee", "agent:claude", "--permission", "read", "MEM-4"); err != nil || !strings.Contains(out, "GR-1 granted") {
		t.Fatalf("share failed: %q err=%v", out, err)
	}
	if out, err := mem("claude", "show", "MEM-4"); err != nil || !strings.Contains(out, "grant:GR-1") {
		t.Fatalf("claude read after grant failed: %q err=%v", out, err)
	}
	if out, err := mem("", "status"); err != nil || !strings.Contains(out, "fts_watermark=") {
		t.Fatalf("status failed: %q err=%v", out, err)
	}
	if out, err := mem("", "compress", "--title", "Combined auth notes", "--reason", "merge", "MEM-3", "MEM-4"); err != nil || !strings.Contains(out, "compressed from MEM-3, MEM-4") {
		t.Fatalf("compress failed: %q err=%v", out, err)
	}

	exportPath := filepath.Join(t.TempDir(), "mem.jsonl")
	if _, err := mem("", "export", exportPath); err != nil {
		t.Fatalf("export: %v", err)
	}
	db2 := filepath.Join(t.TempDir(), "factory2.db")
	t.Setenv("FACTORY_AGENT", "")
	var impOut strings.Builder
	if err := runMemory([]string{"import", "--db", db2, exportPath}, db2, &impOut); err != nil || !strings.Contains(impOut.String(), "imported 1") {
		t.Fatalf("import failed: %q err=%v", impOut.String(), err)
	}
}
