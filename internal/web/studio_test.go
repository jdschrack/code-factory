package web

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/jdschrack/code-factory/internal/design"
)

func TestStudioRESTAndCommentChatWake(t *testing.T) {
	mock := filepath.Join(t.TempDir(), "mock-claude.sh")
	if err := os.WriteFile(mock, []byte("#!/bin/sh\nprintf '{\"type\":\"result\",\"result\":\"updated design\"}\\n'\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_DESIGNER_BIN", mock)
	f := newFixture(t)

	if docs := f.want(200, "GET", "/api/studio/docs", "")["documents"].([]any); len(docs) != 0 {
		t.Fatalf("initial docs = %v, want empty", docs)
	}

	created := f.want(201, "POST", "/api/studio/docs", `{"id":"home","name":"Home Flow","starter":true}`)
	doc := created["document"].(map[string]any)
	if doc["id"] != "home" || doc["version"] != 1.0 {
		t.Fatalf("created = %v", doc)
	}

	// Duplicate slug fails with 409.
	f.want(409, "POST", "/api/studio/docs", `{"id":"home","name":"Home Flow"}`)
	// Bad slug fails with 400.
	f.want(400, "POST", "/api/studio/docs", `{"id":"../evil","name":"Evil"}`)

	// Export Lit and HTML/CSS.
	exp := f.want(200, "GET", "/api/studio/docs/home/export?target=fr_home_390_light", "")
	if !strings.Contains(exp["lit"].(string), "extends LitElement") || !strings.Contains(exp["html"].(string), "Home Flow") {
		t.Fatalf("unexpected export: %v", exp)
	}

	// Audit endpoint.
	audit := f.want(200, "GET", "/api/studio/docs/home/audit", "")
	if audit["doc_id"] != "home" {
		t.Fatalf("audit = %v", audit)
	}

	// Tokens fallback works without design/system/tokens.json.
	tok := f.want(200, "GET", "/api/studio/tokens", "")
	if tok["color"] == nil {
		t.Fatalf("tokens = %v", tok)
	}

	// Save with optimistic version check.
	doc["name"] = "Home Flow v2"
	saveBody, _ := json.Marshal(map[string]any{"document": doc, "expected_version": 1})
	saved := f.want(200, "PUT", "/api/studio/docs/home", string(saveBody))["document"].(map[string]any)
	if saved["version"] != 2.0 {
		t.Fatalf("saved version = %v, want 2", saved["version"])
	}
	// Stale version fails with 409.
	f.want(409, "PUT", "/api/studio/docs/home", string(saveBody))

	// Context round-trip for human <-> MCP awareness.
	f.want(200, "PUT", "/api/studio/context", `{"doc_id":"home","page_id":"pg_main","frame_id":"fr_home_390_light","node_id":"nd_cta_btn","mode":"design","zoom":1}`)
	ctxOut := f.want(200, "GET", "/api/studio/context", "")
	if ctxOut["node_id"] != "nd_cta_btn" {
		t.Fatalf("context = %v", ctxOut)
	}

	// Comment pin targeting #general with @designer wakes designer and posts to chat.
	pinRes := f.want(201, "POST", "/api/studio/docs/home/comments", `{"page_id":"pg_main","frame_id":"fr_home_390_light","node_id":"nd_cta_btn","x":80,"y":120,"body":"@designer make CTA fuller width","channel_id":1}`)
	pin := pinRes["comment"].(map[string]any)
	woken := pinRes["woken"].([]any)
	if len(woken) != 1 || woken[0] != "designer" {
		t.Fatalf("woken = %v, want [designer]", woken)
	}
	pinID := pin["id"].(string)
	f.want(200, "POST", "/api/studio/docs/home/comments/"+pinID+"/reply", `{"body":"Done!"}`)
	f.want(200, "POST", "/api/studio/docs/home/comments/"+pinID+"/resolve", `{"resolved":true}`)

	for f.mgr.AnyRunning() {
		time.Sleep(10 * time.Millisecond)
	}
	f.want(200, "DELETE", "/api/studio/docs/home", "", func(r *http.Request) { r.Header.Del("Content-Type") })
	f.want(404, "GET", "/api/studio/docs/home", "")

	// Shared editable blocks library endpoints.
	blocks := f.want(200, "GET", "/api/studio/blocks", "")
	if list, _ := blocks["blocks"].([]any); len(list) < 12 {
		t.Fatalf("default blocks = %v", blocks)
	}
	blocksRaw, _ := json.Marshal(blocks)
	savedBlocks := f.want(200, "PUT", "/api/studio/blocks", string(blocksRaw))
	if savedBlocks["version"] != 1.0 {
		t.Fatalf("saved blocks version = %v", savedBlocks["version"])
	}
}

func TestSSEBroadcastsExternalMCPDesignWrites(t *testing.T) {
	f := newFixture(t)
	go f.srv.Serve()

	resp, err := http.Get(f.srv.URL() + "api/events?token=" + f.srv.token)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	lines := make(chan string, 64)
	go func() {
		defer close(lines)
		for sc := bufio.NewScanner(resp.Body); sc.Scan(); {
			lines <- sc.Text()
		}
	}()
	expect := func(want string) {
		t.Helper()
		timeout := time.After(4 * time.Second)
		for {
			select {
			case line, open := <-lines:
				if !open {
					t.Fatalf("stream closed before %q", want)
				}
				if line == want {
					return
				}
			case <-timeout:
				t.Fatalf("timed out waiting for %q", want)
			}
		}
	}
	expect(": connected")

	// Simulate an external `factory design-mcp` process writing directly to design/studio/.
	extStore := design.NewStore(f.srv.root)
	if _, err := extStore.Create("mcp-live", "MCP Live", true, "designer"); err != nil {
		t.Fatal(err)
	}
	expect("event: design")
}
