package memory

import (
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

func TestModesShapeToolResults(t *testing.T) {
	st, err := store.Open(filepath.Join(t.TempDir(), "f.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	for range 60 {
		if _, err := st.RecordMemory(store.MemoryInput{Kind: "pitfall", Scope: "project", Title: "replay", Summary: "webhook replay is not checked anywhere in the handler", Body: "long detail", Actor: "QA"}); err != nil {
			t.Fatal(err)
		}
	}
	call := func(tool, args string) string {
		res := handleMCPRequest(st, rpcRequest{ID: json.RawMessage("1"), Method: "tools/call",
			Params: json.RawMessage(`{"name":"` + tool + `","arguments":` + args + `}`)})
		raw, _ := json.Marshal(res.Result)
		return string(raw)
	}

	t.Setenv(agents.ModeEnv, agents.ModeLean)
	got := call("memory_query", `{"limit":60}`)
	if !strings.Contains(got, "(state=active, warn=none)") || !strings.Contains(got, "more; narrow the query") || strings.Contains(got, "long detail") || len(got) > store.ManifestMaxChars+200 {
		t.Fatalf("lean query (%d bytes): %s", len(got), got)
	}
	if got := call("memory_show", `{"id":"MEM-1"}`); !strings.Contains(got, "long detail") {
		t.Fatalf("lean show: %s", got)
	}

	t.Setenv(agents.ModeEnv, agents.ModeOff)
	if got := call("memory_query", `{}`); !strings.Contains(got, "disabled") {
		t.Fatalf("off query: %s", got)
	}
}
