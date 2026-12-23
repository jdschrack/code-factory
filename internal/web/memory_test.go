package web

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

func TestMemoryEndpoints(t *testing.T) {
	root := t.TempDir()
	st, err := store.Open(filepath.Join(root, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := agents.NewManager(st, root)
	defer mgr.Shutdown()

	srv, err := NewServer(st, mgr, root, Options{Addr: "127.0.0.1:0"})
	if err != nil {
		t.Fatal(err)
	}
	defer srv.Shutdown(t.Context())
	h := srv.Handler()
	host := strings.TrimPrefix(strings.TrimSuffix(srv.URL(), "/"), "http://")

	do := func(method, path string, body any) *httptest.ResponseRecorder {
		t.Helper()
		var buf bytes.Buffer
		if body != nil {
			_ = json.NewEncoder(&buf).Encode(body)
		}
		req := httptest.NewRequest(method, "http://"+host+path, &buf)
		req.Host = host
		req.Header.Set("X-Factory-Token", srv.token)
		if body != nil {
			req.Header.Set("Content-Type", "application/json")
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}

	// Create memory via POST /api/memory.
	rec := do(http.MethodPost, "/api/memory", map[string]any{
		"kind":  "ruling",
		"scope": "project",
		"title": "Opaque request IDs only",
		"body":  "Never log raw user secrets.",
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create memory status=%d body=%s", rec.Code, rec.Body.String())
	}

	// Query memory via GET /api/memory?q=Opaque.
	rec = do(http.MethodGet, "/api/memory?q=Opaque", nil)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "MEM-1") {
		t.Fatalf("list memory status=%d body=%s", rec.Code, rec.Body.String())
	}

	// Reinforce via POST /api/memory/MEM-1/lifecycle.
	rec = do(http.MethodPost, "/api/memory/MEM-1/lifecycle", map[string]any{"action": "reinforce"})
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"reinforce_count":1`) {
		t.Fatalf("lifecycle status=%d body=%s", rec.Code, rec.Body.String())
	}

	// Supersede via POST /api/memory/MEM-1/supersede.
	rec = do(http.MethodPost, "/api/memory/MEM-1/supersede", map[string]any{
		"title":  "Opaque request IDs v2",
		"body":   "Use trace_id and request_id.",
		"reason": "added trace_id",
	})
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), "MEM-2") {
		t.Fatalf("supersede status=%d body=%s", rec.Code, rec.Body.String())
	}

	// Detail GET /api/memory/MEM-1 shows superseded_by MEM-2.
	rec = do(http.MethodGet, "/api/memory/MEM-1", nil)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"superseded_by":"MEM-2"`) {
		t.Fatalf("get memory status=%d body=%s", rec.Code, rec.Body.String())
	}

	// Rebuild index via POST /api/memory/rebuild.
	rec = do(http.MethodPost, "/api/memory/rebuild", map[string]any{})
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"indexed":1`) {
		t.Fatalf("rebuild status=%d body=%s", rec.Code, rec.Body.String())
	}
}
