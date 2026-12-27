package memory

import (
	"bytes"
	"context"
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jdschrack/code-factory/internal/store"
)

func TestServeMCPRoundTrip(t *testing.T) {
	st, err := store.Open(filepath.Join(t.TempDir(), "chat.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()

	reqs := []string{
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"memory_record","arguments":{"kind":"ruling","scope":"project","title":"Opaque request_id","body":"Log request_id only."}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"memory_query","arguments":{"query":"request_id"}}}`,
		`{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"memory_update","arguments":{"id":"MEM-1","body":"Log request_id and correlation_id.","reason":"added correlation_id"}}}`,
		`{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"memory_supersede","arguments":{"id":"MEM-1","body":"Log request_id and trace_id.","reason":"added trace_id"}}}`,
		`{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"memory_record","arguments":{"kind":"ruling","scope":"project","visibility":"restricted","title":"Security checklist","body":"Check DPoP replay window."}}}`,
		`{"jsonrpc":"2.0","id":8,"method":"tools/call","params":{"name":"memory_share","arguments":{"target_id":"MEM-3","grantee":"agent:builder","permission":"read","reason":"review"}}}`,
		`{"jsonrpc":"2.0","id":9,"method":"tools/call","params":{"name":"memory_revoke","arguments":{"grant_id":"GR-1","reason":"done"}}}`,
		`{"jsonrpc":"2.0","id":10,"method":"tools/call","params":{"name":"memory_compress","arguments":{"source_ids":["MEM-2","MEM-3"],"title":"Unified security logging rules","body":"Log request_id and check DPoP replay window.","reason":"consolidate"}}}`,
		`{"jsonrpc":"2.0","id":11,"method":"tools/call","params":{"name":"memory_status","arguments":{}}}`,
	}

	var out bytes.Buffer
	if err := ServeMCP(context.Background(), st, strings.NewReader(strings.Join(reqs, "\n")+"\n"), &out); err != nil {
		t.Fatalf("ServeMCP: %v", err)
	}
	lines := strings.Split(strings.TrimSpace(out.String()), "\n")
	if len(lines) != len(reqs) {
		t.Fatalf("got %d responses, want %d:\n%s", len(lines), len(reqs), out.String())
	}
	for i, line := range lines {
		var resp map[string]any
		if err := json.Unmarshal([]byte(line), &resp); err != nil {
			t.Fatalf("line %d invalid JSON: %v", i, err)
		}
		if resp["error"] != nil {
			t.Fatalf("line %d returned error: %v", i, resp["error"])
		}
	}
	if !strings.Contains(lines[3], "MEM-1") || !strings.Contains(lines[4], `\"version\": 2`) || !strings.Contains(lines[5], "MEM-2") || !strings.Contains(lines[7], "GR-1") || !strings.Contains(lines[9], "MEM-4") || !strings.Contains(lines[10], "fts_lag") {
		t.Fatalf("unexpected MCP responses:\n%s", out.String())
	}
}
