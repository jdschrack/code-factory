package design

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStoreCRUDConflictAndSecurity(t *testing.T) {
	root := t.TempDir()
	st := NewStore(root)

	if list, err := st.List(); err != nil || len(list) != 0 {
		t.Fatalf("empty List = %v, %v", list, err)
	}

	// Reject path traversal and bad slugs.
	for _, bad := range []string{"../escape", "UPPER", "a/b", "with space", "-leading"} {
		if _, err := st.Create(bad, "Bad", false, "human"); !errors.Is(err, ErrInvalidSlug) {
			t.Fatalf("Create(%q) = %v, want ErrInvalidSlug", bad, err)
		}
		if _, err := st.Get(bad); !errors.Is(err, ErrInvalidSlug) {
			t.Fatalf("Get(%q) = %v, want ErrInvalidSlug", bad, err)
		}
	}

	doc, err := st.Create("home-flow", "Home Flow", true, "human")
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if doc.Version != 1 || len(doc.Pages) != 1 || len(doc.Pages[0].Frames) != 2 {
		t.Fatalf("unexpected starter doc: v=%d pages=%d", doc.Version, len(doc.Pages))
	}
	if _, err := st.Create("home-flow", "Dup", false, "human"); !errors.Is(err, ErrAlreadyExists) {
		t.Fatalf("duplicate Create = %v, want ErrAlreadyExists", err)
	}

	fp1 := st.Fingerprint()
	if fp1 == "" {
		t.Fatal("expected non-empty fingerprint")
	}

	// Optimistic version check.
	doc.Name = "Updated Home Flow"
	saved, err := st.Save(doc, 1, "human")
	if err != nil || saved.Version != 2 {
		t.Fatalf("Save = v%d, %v", saved.Version, err)
	}
	if _, err := st.Save(doc, 1, "human"); !errors.Is(err, ErrVersionConflict) {
		t.Fatalf("stale Save = %v, want ErrVersionConflict", err)
	}

	// Context persistence for human <-> agent awareness.
	wantCtx := StudioContext{DocID: "home-flow", PageID: "pg_main", FrameID: "fr_home_390_light", NodeID: "nd_cta_btn", Mode: "design", Zoom: 1}
	if err := st.WriteContext(wantCtx); err != nil {
		t.Fatalf("WriteContext: %v", err)
	}
	gotCtx, err := st.ReadContext()
	if err != nil || gotCtx.NodeID != "nd_cta_btn" || gotCtx.DocID != "home-flow" {
		t.Fatalf("ReadContext = %+v, %v", gotCtx, err)
	}

	if err := st.Delete("home-flow"); err != nil {
		t.Fatalf("Delete: %v", err)
	}
	if _, err := st.Get("home-flow"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("Get after Delete = %v, want ErrNotFound", err)
	}
}

func TestSanitizationAllowsLitTagsAndBlocksXSS(t *testing.T) {
	doc := &Document{
		ID:   "sec-test",
		Name: "Security Test",
		Pages: []Page{{
			ID: "p1", Name: "P1",
			Frames: []Frame{{
				ID: "f1", Name: "F1", Width: 390, Height: 600, Theme: "dark",
				Children: []Node{
					{
						ID:   "n1",
						Name: "Bad Script",
						Kind: "container",
						Tag:  "script",
						Attrs: map[string]string{
							"onclick":    "alert(1)",
							"href":       "javascript:alert(1)",
							"aria-label": "Safe Label",
						},
						Style: map[string]string{
							"background":  "url(javascript:alert(1))",
							"color":       "var(--ui-ink)",
							"fontSize":    "1rem",
							"evil;inject": "red",
						},
					},
					{
						ID:   "n2",
						Name: "Custom Lit",
						Kind: "lit-component",
						Tag:  "ui-status-card",
						Text: "98% `${ok}`",
					},
				},
			}},
		}},
	}
	if err := doc.NormalizeAndValidate(); err != nil {
		t.Fatalf("NormalizeAndValidate: %v", err)
	}
	n1 := doc.Pages[0].Frames[0].Children[0]
	if n1.Tag != "div" {
		t.Fatalf("script tag not downgraded: %q", n1.Tag)
	}
	if _, bad := n1.Attrs["onclick"]; bad {
		t.Fatalf("onclick survived: %v", n1.Attrs)
	}
	if _, bad := n1.Attrs["href"]; bad {
		t.Fatalf("javascript href survived: %v", n1.Attrs)
	}
	if n1.Attrs["aria-label"] != "Safe Label" {
		t.Fatalf("aria-label dropped: %v", n1.Attrs)
	}
	if _, bad := n1.Style["background"]; bad {
		t.Fatalf("url() style survived: %v", n1.Style)
	}
	if n1.Style["font-size"] != "1rem" || n1.Style["color"] != "var(--ui-ink)" {
		t.Fatalf("valid styles mutated: %v", n1.Style)
	}

	n2 := doc.Pages[0].Frames[0].Children[1]
	if n2.Tag != "ui-status-card" {
		t.Fatalf("custom Lit tag not preserved: %q", n2.Tag)
	}
}

func TestCodegenLitAndHTMLCSS(t *testing.T) {
	doc := NewStarterDocument("demo", "Demo")
	res, err := ExportCode(doc, "fr_home_390_light")
	if err != nil {
		t.Fatalf("ExportCode: %v", err)
	}
	for _, want := range []string{
		"import { LitElement, html, css } from 'lit';",
		"static styles = css`",
		"@click=${() => this._navigate('fr_create_390_light')}",
		"customElements.define('",
		"var(--ui-surface-ground)",
	} {
		if !strings.Contains(res.Lit, want) {
			t.Fatalf("Lit export missing %q:\n%s", want, res.Lit)
		}
	}
	if !strings.Contains(res.HTML, `data-navigate="fr_create_390_light"`) || !strings.Contains(res.CSS, ".ui-screen") {
		t.Fatalf("HTML/CSS export invalid:\nHTML:\n%s\nCSS:\n%s", res.HTML, res.CSS)
	}

	// Component export emits Lit reactive static properties + constructor defaults.
	doc.Components = []ComponentDef{{
		ID:    "cmp_status",
		Name:  "Agent Status Card",
		Tag:   "ui-agent-status-card",
		Props: map[string]string{"agent": "builder", "state": "running"},
		Template: Node{
			ID: "nd_root", Name: "Card", Kind: "card", Tag: "section", Classes: []string{"ui-card"}, Text: "Working",
		},
	}}
	compRes, err := ExportCode(doc, "cmp_status")
	if err != nil {
		t.Fatalf("ExportCode(component): %v", err)
	}
	for _, want := range []string{
		"static properties = {",
		"agent: { type: String },",
		"this.agent = 'builder';",
		"customElements.define('ui-agent-status-card', UiAgentStatusCard);",
	} {
		if !strings.Contains(compRes.Lit, want) {
			t.Fatalf("component Lit missing %q:\n%s", want, compRes.Lit)
		}
	}
}

func TestAuditDetectsIssues(t *testing.T) {
	doc := &Document{
		ID: "audit-doc", Name: "Audit",
		Pages: []Page{{
			ID: "p1", Name: "P1",
			Frames: []Frame{{
				ID: "f1", Name: "Mobile", Width: 390, Height: 600, Theme: "light", Background: "#ffffff",
				Children: []Node{{
					ID:          "b1",
					Name:        "Tiny Icon Btn",
					Kind:        "button",
					Tag:         "button",
					Style:       map[string]string{"height": "28px", "color": "#111111"},
					Interaction: &Interaction{Trigger: "click", Action: "navigate", TargetFrameID: "missing_frame"},
				}},
			}},
		}},
		Comments: []Comment{{ID: "c1", PageID: "p1", FrameID: "f1", Author: "human", Body: "Fix spacing"}},
	}
	rep := Audit(doc, "")
	if rep.Errors != 2 || rep.Warnings != 3 || rep.Infos != 1 {
		t.Fatalf("Audit counts = E:%d W:%d I:%d, want E:2 W:3 I:1; findings=%+v", rep.Errors, rep.Warnings, rep.Infos, rep.Findings)
	}
}

func TestMCPServerEndToEnd(t *testing.T) {
	root := t.TempDir()
	// Also test fallback default tokens before writing tokens.json.
	st := NewStore(root)
	if tok, err := st.LoadTokens(); err != nil || tok["color"] == nil {
		t.Fatalf("default LoadTokens = %v, %v", tok, err)
	}

	// Seed a project tokens.json for design_list_tokens.
	if err := os.MkdirAll(filepath.Join(root, "design", "system"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "design", "system", "tokens.json"),
		[]byte(`{"color":{"tokens":[{"name":"ui-accent","value":{"light":"#f0500f"}}]}}`), 0o644); err != nil {
		t.Fatal(err)
	}

	reqs := []string{
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}`,
		`{"jsonrpc":"2.0","method":"notifications/initialized"}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"design_create_document","arguments":{"id":"onboarding","name":"Onboarding","starter":true,"actor":"designer"}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"design_add_node","arguments":{"doc_id":"onboarding","parent_id":"fr_home_390_light","node":{"id":"nd_custom","name":"Alert","kind":"card","tag":"ui-alert-banner","text":"Service alert","classes":["ui-banner"]},"actor":"designer"}}}`,
		`{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"design_export_code","arguments":{"doc_id":"onboarding","target_id":"nd_custom","format":"lit"}}}`,
		`{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"design_list_tokens","arguments":{"query":"accent"}}}`,
		`{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"design_comment","arguments":{"doc_id":"onboarding","action":"add","frame_id":"fr_home_390_light","x":120,"y":80,"body":"Check contrast","actor":"designer"}}}`,
		`{"jsonrpc":"2.0","id":8,"method":"tools/call","params":{"name":"design_audit","arguments":{"doc_id":"onboarding"}}}`,
	}

	var out bytes.Buffer
	if err := ServeMCP(context.Background(), st, strings.NewReader(strings.Join(reqs, "\n")+"\n"), &out); err != nil {
		t.Fatalf("ServeMCP: %v", err)
	}
	lines := strings.Split(strings.TrimSpace(out.String()), "\n")
	if len(lines) != 8 { // 9 messages minus 1 notification
		t.Fatalf("got %d responses, want 8:\n%s", len(lines), out.String())
	}
	for i, line := range lines {
		var resp rpcResponse
		if err := json.Unmarshal([]byte(line), &resp); err != nil {
			t.Fatalf("resp %d invalid JSON: %v", i, err)
		}
		if resp.Error != nil {
			t.Fatalf("resp %d error: %+v", i, resp.Error)
		}
	}
	// Verify the node and comment persisted to disk.
	doc, err := st.Get("onboarding")
	if err != nil {
		t.Fatalf("Get(onboarding): %v", err)
	}
	if _, _, _, n, _ := doc.FindNode("nd_custom"); n == nil || n.Tag != "ui-alert-banner" {
		t.Fatalf("nd_custom missing or wrong tag: %+v", n)
	}
	if len(doc.Comments) != 1 || doc.Comments[0].Author != "designer" {
		t.Fatalf("comments = %+v", doc.Comments)
	}
}

func TestBlocksLibraryPersistenceAndMCP(t *testing.T) {
	root := t.TempDir()
	st := NewStore(root)

	lib, err := st.GetBlocks()
	if err != nil || len(lib.Blocks) < 12 {
		t.Fatalf("default GetBlocks = %d, %v", len(lib.Blocks), err)
	}
	lib.Blocks = append(lib.Blocks, BlockDef{
		ID:       "blk_custom",
		Group:    "Custom",
		Name:     "Alert Pill",
		Template: Node{ID: "nd_ap", Name: "Alert", Kind: "badge", Tag: "span", Text: "High"},
	})
	saved, err := st.SaveBlocks(lib, "human")
	if err != nil || saved.Version != 1 {
		t.Fatalf("SaveBlocks = %v, %v", saved, err)
	}
	loaded, err := st.GetBlocks()
	if err != nil || len(loaded.Blocks) != len(lib.Blocks) {
		t.Fatalf("reloaded blocks = %d, %v", len(loaded.Blocks), err)
	}

	// MCP upsert & delete block.
	reqs := []string{
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"design_upsert_block","arguments":{"id":"blk_mcp","group":"Custom","name":"Summary Card","template":{"name":"Summary","kind":"card","tag":"section","text":"Ready"},"actor":"designer"}}}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"design_list_blocks","arguments":{}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"design_delete_block","arguments":{"id":"blk_mcp","actor":"designer"}}}`,
	}
	var out bytes.Buffer
	if err := ServeMCP(context.Background(), st, strings.NewReader(strings.Join(reqs, "\n")+"\n"), &out); err != nil {
		t.Fatalf("ServeMCP blocks: %v", err)
	}
	for _, line := range strings.Split(strings.TrimSpace(out.String()), "\n") {
		var resp rpcResponse
		if err := json.Unmarshal([]byte(line), &resp); err != nil || resp.Error != nil {
			t.Fatalf("bad MCP block resp: %s", line)
		}
	}
}
