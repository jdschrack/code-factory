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
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "MEM-1") || !strings.Contains(rec.Body.String(), `"mode":"full"`) {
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

	// Rebuild index (and canonical replay) via POST /api/memory/rebuild.
	rec = do(http.MethodPost, "/api/memory/rebuild", map[string]any{"canonical": true})
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"indexed":1`) || !strings.Contains(rec.Body.String(), `"replayed_events"`) {
		t.Fatalf("canonical rebuild status=%d body=%s", rec.Code, rec.Body.String())
	}

	// Update in-place v2, status, grant & revoke, decay.
	rec = do(http.MethodPost, "/api/memory/MEM-2/update", map[string]any{"body": "Use trace_id, request_id, span_id.", "reason": "added span_id"})
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"version":2`) {
		t.Fatalf("update status=%d body=%s", rec.Code, rec.Body.String())
	}
	rec = do(http.MethodPost, "/api/memory/MEM-2/grants", map[string]any{"grantee": "agent:builder", "permission": "read", "reason": "shared"})
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"GR-1"`) {
		t.Fatalf("grant status=%d body=%s", rec.Code, rec.Body.String())
	}
	rec = do(http.MethodPost, "/api/memory/grants/GR-1/revoke", map[string]any{"reason": "done"})
	if rec.Code != http.StatusOK {
		t.Fatalf("revoke status=%d body=%s", rec.Code, rec.Body.String())
	}
	rec = do(http.MethodGet, "/api/memory/status", nil)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"fts_lag":0`) {
		t.Fatalf("status endpoint code=%d body=%s", rec.Code, rec.Body.String())
	}
	rec = do(http.MethodPost, "/api/memory/decay", map[string]any{"days": 30})
	if rec.Code != http.StatusOK {
		t.Fatalf("decay status=%d body=%s", rec.Code, rec.Body.String())
	}
}
