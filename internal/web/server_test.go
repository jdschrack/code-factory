package web

import (
	"bufio"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

type fixture struct {
	t   *testing.T
	st  *store.Store
	mgr *agents.Manager
	srv *Server
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	root := t.TempDir()
	st, err := store.Open(filepath.Join(root, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	mgr := agents.NewManager(st, root)
	srv, err := NewServer(st, mgr, root, Options{Addr: "127.0.0.1:0"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = srv.Shutdown(context.Background())
		mgr.Shutdown()
		st.Close()
	})
	return &fixture{t: t, st: st, mgr: mgr, srv: srv}
}

// do sends an authenticated request through the handler and decodes the JSON reply.
func (f *fixture) do(method, path, body string, edit ...func(*http.Request)) (*httptest.ResponseRecorder, map[string]any) {
	f.t.Helper()
	req := httptest.NewRequest(method, f.srv.URL()+strings.TrimPrefix(path, "/"), strings.NewReader(body))
	req.Header.Set("X-Factory-Token", f.srv.token)
	if method != http.MethodGet {
		req.Header.Set("Content-Type", "application/json")
	}
	for _, fn := range edit {
		fn(req)
	}
	rec := httptest.NewRecorder()
	f.srv.Handler().ServeHTTP(rec, req)
	var out map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return rec, out
}

func (f *fixture) want(status int, method, path, body string, edit ...func(*http.Request)) map[string]any {
	f.t.Helper()
	rec, out := f.do(method, path, body, edit...)
	if rec.Code != status {
		f.t.Fatalf("%s %s = %d, want %d (body %s)", method, path, rec.Code, status, rec.Body)
	}
	return out
}

func TestLoopbackOnly(t *testing.T) {
	for _, addr := range []string{"0.0.0.0:7420", "192.168.1.10:7420", ":7420", "example.com:80", "[::]:7420", "nonsense"} {
		if ValidateLoopbackAddr(addr) == nil {
			t.Errorf("%q accepted, want refusal", addr)
		}
		if _, err := NewServer(nil, nil, "", Options{Addr: addr}); err == nil {
			t.Errorf("NewServer bound %q", addr)
		}
	}
	for _, addr := range []string{"127.0.0.1:7420", "127.9.9.9:0", "[::1]:7420", "localhost:0"} {
		if err := ValidateLoopbackAddr(addr); err != nil {
			t.Errorf("%q refused: %v", addr, err)
		}
	}
}

// Every accepted loopback address must serve its own advertised URL.
func TestNonDefaultLoopbackAddressIsUsable(t *testing.T) {
	srv, err := NewServer(nil, nil, "", Options{Addr: "127.0.0.2:0"})
	if err != nil {
		t.Skipf("127.0.0.2 not bindable here: %v", err)
	}
	defer srv.Shutdown(context.Background())
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, httptest.NewRequest("GET", srv.URL()+"healthz", nil))
	if rec.Code != 200 {
		t.Fatalf("GET %shealthz = %d, want 200", srv.URL(), rec.Code)
	}
}

func TestGuards(t *testing.T) {
	f := newFixture(t)
	noToken := func(r *http.Request) { r.Header.Del("X-Factory-Token") }

	health := f.want(200, "GET", "/healthz", "", noToken)
	if health["ok"] != true || int(health["pid"].(float64)) != os.Getpid() {
		t.Fatalf("healthz = %v", health)
	}
	if strings.Contains(f.srv.token, "{") || len(f.srv.token) != 64 {
		t.Fatalf("token = %q, want 32 random bytes as hex", f.srv.token)
	}

	f.want(401, "GET", "/api/channels", "", noToken)
	f.want(401, "GET", "/api/channels", "", func(r *http.Request) { r.Header.Set("X-Factory-Token", "wrong") })
	// Only the SSE endpoint may take the token from the query string.
	f.want(401, "GET", "/api/channels?token="+f.srv.token, "", noToken)
	f.want(401, "GET", "/api/events", "", noToken)

	f.want(403, "POST", "/api/relay", `{"enabled":true,"max_hops":1}`, func(r *http.Request) { r.Header.Set("Origin", "https://evil.example") })
	f.want(403, "GET", "/api/channels", "", func(r *http.Request) { r.Host = "evil.example:7420" }) // DNS rebinding
	f.want(403, "GET", "/", "", func(r *http.Request) { r.Host = "evil.example:7420" })
	f.want(415, "POST", "/api/relay", `{"enabled":true,"max_hops":1}`, func(r *http.Request) { r.Header.Set("Content-Type", "text/plain") })
	f.want(413, "POST", "/api/channels", `{"name":"`+strings.Repeat("x", maxBody)+`"}`)
	f.want(200, "POST", "/api/relay", `{"enabled":true,"max_hops":2}`, func(r *http.Request) {
		r.Header.Set("Origin", strings.TrimSuffix(f.srv.URL(), "/"))
	})

	rec, _ := f.do("GET", "/", "", noToken)
	page := rec.Body.String()
	if rec.Code != 200 || !strings.Contains(page, `<meta name="factory-token" content="`+f.srv.token+`">`) {
		t.Fatalf("GET / = %d, token meta missing", rec.Code)
	}
	for header, want := range map[string]string{
		"Cache-Control":           "no-store",
		"X-Frame-Options":         "DENY",
		"X-Content-Type-Options":  "nosniff",
		"Content-Security-Policy": csp,
	} {
		if got := rec.Header().Get(header); got != want {
			t.Errorf("%s = %q, want %q", header, got, want)
		}
	}
	if rec, _ := f.do("GET", "/static/app.js", "", noToken); rec.Code != 200 || !strings.Contains(rec.Body.String(), "EventSource") {
		t.Fatalf("GET /static/app.js = %d", rec.Code)
	}
}

func TestRenderMarkdownDropsActiveContent(t *testing.T) {
	out := renderMarkdown("**bold** <img src=x onerror=alert(1)> [x](javascript:alert(1))\n\n<script>alert(1)</script>\n\n| a |\n|---|\n| 1 |")
	if !strings.Contains(out, "<strong>bold</strong>") || !strings.Contains(out, "<table>") {
		t.Fatalf("markdown not rendered: %s", out)
	}
	for _, bad := range []string{"<script", "<img", "onerror", "javascript:"} {
		if strings.Contains(out, bad) {
			t.Fatalf("rendered HTML keeps %q: %s", bad, out)
		}
	}
}

func TestChannelsMessagesAndAgents(t *testing.T) {
	mock := filepath.Join(t.TempDir(), "mock-claude.sh")
	if err := os.WriteFile(mock, []byte("#!/bin/sh\nprintf '{\"type\":\"result\",\"result\":\"on it\"}\\n'\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_CLAUDE_BIN", mock)
	f := newFixture(t)

	boot := f.want(200, "GET", "/api/bootstrap", "")
	for _, key := range []string{"channels", "project", "agents", "relay", "runs"} {
		if _, ok := boot[key]; !ok {
			t.Fatalf("bootstrap missing %q: %v", key, boot)
		}
	}
	if agent := boot["agents"].([]any)[0].(map[string]any); agent["meta"].(map[string]any)["perm_badge"] == nil || agent["snapshot"].(map[string]any)["queue_len"] == nil {
		t.Fatalf("agent JSON is not snake_case: %v", agent)
	}

	f.want(400, "POST", "/api/channels", `{"name":"  "}`)
	ch := f.want(200, "POST", "/api/channels", `{"name":"Feat Web","branch":"feat/web"}`)["channel"].(map[string]any)
	if ch["name"] != "feat-web" || ch["branch"] != "feat/web" {
		t.Fatalf("created channel = %v", ch)
	}
	base := "/api/channels/" + strings.TrimSuffix(string(mustJSON(t, ch["id"])), ".0")

	if got := f.want(200, "PATCH", base+"/branch", `{"branch":"none"}`)["channel"].(map[string]any); got["branch"] != "" {
		t.Fatalf("branch not cleared: %v", got)
	}
	if list := f.want(200, "GET", "/api/channels", "")["channels"].([]any); len(list) != 2 || list[0].(map[string]any)["name"] != "general" {
		t.Fatalf("channels = %v", list)
	}
	f.want(404, "GET", "/api/channels/999/messages", "")
	f.want(400, "POST", base+"/messages", `{"body":" "}`)

	// A slash command goes through the shared dispatcher.
	cmd := f.want(200, "POST", base+"/messages", `{"body":"/relay off 3"}`)
	if cmd["kind"] != "command" || cmd["command_result"].(map[string]any)["is_error"] != false {
		t.Fatalf("command reply = %v", cmd)
	}
	if on, hops := f.mgr.RelayConfig(); on || hops != 3 {
		t.Fatalf("relay = (%v, %d), want (false, 3)", on, hops)
	}
	f.want(400, "POST", "/api/relay", `{"enabled":true,"max_hops":201}`)
	if relay := f.want(200, "POST", "/api/relay", `{"enabled":true,"max_hops":2}`); relay["enabled"] != true || relay["max_hops"] != 2.0 {
		t.Fatalf("relay reply = %v", relay)
	}

	// A mention wakes the agent, whose reply lands in the channel.
	posted := f.want(200, "POST", base+"/messages", `{"body":"@claude build it"}`)
	if posted["kind"] != "message" || len(posted["woken"].([]any)) != 1 || posted["message"].(map[string]any)["sender"] != "YOU" {
		t.Fatalf("post reply = %v", posted)
	}
	var msgs []any
	for deadline := time.Now().Add(5 * time.Second); len(msgs) < 2 && time.Now().Before(deadline); time.Sleep(20 * time.Millisecond) {
		msgs, _ = f.want(200, "GET", base+"/messages?limit=50", "")["messages"].([]any)
	}
	if len(msgs) != 2 || msgs[1].(map[string]any)["body"] != "on it" {
		t.Fatalf("messages = %v", msgs)
	}
	after := strings.TrimSuffix(string(mustJSON(t, msgs[0].(map[string]any)["id"])), ".0")
	if delta := f.want(200, "GET", base+"/messages?after_id="+after, "")["messages"].([]any); len(delta) != 1 {
		t.Fatalf("delta after %s = %v", after, delta)
	}

	if state := f.want(200, "GET", "/api/agents", ""); len(state["agents"].([]any)) != len(agents.AllAgents) || len(state["runs"].([]any)) != 1 {
		t.Fatalf("agents = %v", state)
	}

	for f.mgr.AnyRunning() {
		time.Sleep(10 * time.Millisecond)
	}
	if got := f.want(200, "POST", "/api/agents/all/cancel", `{}`); got["canceled"] != 0.0 {
		t.Fatalf("cancel all = %v", got)
	}
	if got := f.want(200, "POST", "/api/agents/codex/cancel", `{}`); got["canceled"] != false {
		t.Fatalf("cancel codex = %v", got)
	}
	f.want(404, "POST", "/api/agents/nobody/cancel", `{}`)

	if got := f.mgr.Model(agents.AgentID("claude")); got != "sonnet" {
		t.Fatalf("default claude model = %q, want sonnet", got)
	}
	if got := f.want(200, "POST", "/api/agents/claude/model", `{"model":"opus"}`); got["model"] != "opus" || f.mgr.Model(agents.AgentID("claude")) != "opus" {
		t.Fatalf("set model = %v, manager has %q", got, f.mgr.Model(agents.AgentID("claude")))
	}
	f.want(400, "POST", "/api/agents/claude/model", `{"model":"gpt-6-luna"}`)
	f.want(400, "POST", "/api/agents/agy/model", `{"model":"sonnet"}`) // agy's orchestrator chooses its own
	f.want(404, "POST", "/api/agents/nobody/model", `{"model":"sonnet"}`)

	f.want(400, "POST", base+"/reset", `{"agent":"nobody"}`)
	f.want(200, "POST", base+"/reset", `{"agent":"all"}`)
	f.want(400, "POST", "/api/channels/1/archive", `{}`) // #general
	f.want(200, "POST", base+"/archive", `{}`)
	f.want(404, "POST", base+"/archive", `{}`)
}

func mustJSON(t *testing.T, v any) []byte {
	t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestSSEDeliversLiveAndExternalChanges(t *testing.T) {
	f := newFixture(t)
	go f.srv.Serve()

	resp, err := http.Get(f.srv.URL() + "api/events?token=" + f.srv.token)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "text/event-stream" {
		t.Fatalf("GET /api/events = %d %q", resp.StatusCode, resp.Header.Get("Content-Type"))
	}
	lines := make(chan string, 64)
	go func() {
		defer close(lines)
		for sc := bufio.NewScanner(resp.Body); sc.Scan(); {
			lines <- sc.Text()
		}
	}()
	expect := func(want string) {
		t.Helper()
		timeout := time.After(5 * time.Second)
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
				t.Fatalf("no %q line within 5s", want)
			}
		}
	}
	expect(": connected") // the subscription is live from here on
	general, _ := f.st.GetChannel("general")

	// A CLI post right after connecting, before the first 1s poll, must not be mistaken for old history.
	if _, err := f.st.PostMessage(general.ID, "HUMAN", "posted in the first second", 0, 0); err != nil {
		t.Fatal(err)
	}
	expect("event: message")

	f.want(200, "POST", "/api/relay", `{"enabled":false,"max_hops":0}`)
	expect("event: channels")
	f.want(200, "POST", "/api/channels/1/messages", `{"body":"hello from the browser"}`)
	expect("event: message")
	f.mgr.Notify(agents.Event{Kind: agents.EventSnapshot, Agent: agents.AgentID("codex")})
	expect("event: snapshot")

	// `factory-chat post` writes SQLite without telling the manager; the 1s poll must notice.
	time.Sleep(1100 * time.Millisecond)
	for len(lines) > 0 {
		<-lines
	}
	if _, err := f.st.PostMessage(general.ID, "HUMAN", "hello from the cli", 0, 0); err != nil {
		t.Fatal(err)
	}
	expect("event: message")

	// A branch edit and a CLI post inside one poll interval: the post must still be announced.
	time.Sleep(1100 * time.Millisecond)
	for len(lines) > 0 {
		<-lines
	}
	if err := f.st.SetChannelBranch(general.ID, "feat/x"); err != nil {
		t.Fatal(err)
	}
	if _, err := f.st.PostMessage(general.ID, "HUMAN", "posted with a branch edit", 0, 0); err != nil {
		t.Fatal(err)
	}
	expect("event: message")

	// Shutdown must end the stream rather than wait on it.
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := f.srv.Shutdown(ctx); err != nil {
		t.Fatalf("Shutdown with an open SSE stream: %v", err)
	}
	for range lines {
	}
}

func TestCappedWriterStopsAtBudget(t *testing.T) {
	var buf strings.Builder
	c := &cappedWriter{w: &buf, left: 10}
	for _, line := range []string{"12345\n", "67890\n", "abcd\n"} {
		if n, err := c.Write([]byte(line)); err != nil || n != len(line) {
			t.Fatalf("Write(%q) = %d, %v", line, n, err)
		}
	}
	if buf.String() != "12345\n" {
		t.Fatalf("buf = %q, want only the first line", buf.String())
	}
}

func TestOpenWebLogRefusesSymlinkAndFifo(t *testing.T) {
	for name, plant := range map[string]func(path, victim string) error{
		"symlink": func(path, victim string) error { return os.Symlink(victim, path) },
		"fifo":    func(path, _ string) error { return syscall.Mkfifo(path, 0o600) },
	} {
		t.Run(name, func(t *testing.T) {
			root := t.TempDir()
			if err := os.MkdirAll(filepath.Join(root, ".factory"), 0o755); err != nil {
				t.Fatal(err)
			}
			victim := filepath.Join(root, "victim")
			if err := os.WriteFile(victim, []byte("keep"), 0o600); err != nil {
				t.Fatal(err)
			}
			if err := plant(filepath.Join(root, ".factory", "web.log"), victim); err != nil {
				t.Fatal(err)
			}

			logger, f := openWebLog(root)
			logger.Warn("must not land anywhere")

			if f != nil {
				t.Fatal("opened a non-regular web.log")
			}
			if got, _ := os.ReadFile(victim); string(got) != "keep" {
				t.Fatalf("victim = %q", got)
			}
		})
	}
}

func TestOpenWebLogRefusesSymlinkedStateDir(t *testing.T) {
	root, outside := t.TempDir(), t.TempDir()
	if err := os.Symlink(outside, filepath.Join(root, ".factory")); err != nil {
		t.Fatal(err)
	}

	logger, f := openWebLog(root)
	logger.Warn("must not land outside")

	if f != nil {
		t.Fatal("opened web.log through a symlinked agent-chat")
	}
	if entries, _ := os.ReadDir(outside); len(entries) != 0 {
		t.Fatalf("outside dir gained %d entries", len(entries))
	}
}

func TestIssueBoard(t *testing.T) {
	f := newFixture(t)
	f.want(http.StatusBadRequest, "POST", "/api/issues", `{"type":"story","title":" "}`)
	f.want(http.StatusBadRequest, "POST", "/api/issues", `{"type":"story","title":"x","status":"Shipped"}`)
	made := f.want(http.StatusOK, "POST", "/api/issues", `{"type":"story","title":"Passkeys","description":"**body**"}`)
	if issue := made["issue"].(map[string]any); issue["key"] != "EX-1" || issue["status"] != "Backlog" || !strings.Contains(made["html"].(string), "<strong>body</strong>") {
		t.Fatalf("created = %v", made)
	}
	f.want(http.StatusOK, "POST", "/api/issues", `{"type":"bug","title":"Broken"}`)

	board := f.want(http.StatusOK, "GET", "/api/issues", "")
	if board["space"] != "EX" || len(board["issues"].([]any)) != 2 || board["columns"].([]any)[2] != "In Progress" {
		t.Fatalf("board = %v", board)
	}

	f.want(http.StatusBadRequest, "PATCH", "/api/issues/EX-1", `{"status":"Shipped"}`)
	f.want(http.StatusBadRequest, "PATCH", "/api/issues/EX-1", `{"rank":"1"}`)
	f.want(http.StatusNotFound, "PATCH", "/api/issues/EX-9", `{"status":"Done"}`)
	moved := f.want(http.StatusOK, "PATCH", "/api/issues/EX-2", `{"status":"In Progress","before":"EX-1"}`)
	if issue := moved["issue"].(map[string]any); issue["status"] != "In Progress" || issue["rank"] != float64(1) {
		t.Fatalf("moved = %v", moved["issue"])
	}

	f.want(http.StatusBadRequest, "POST", "/api/issues/EX-1/comments", `{"text":"  "}`)
	f.want(http.StatusNotFound, "POST", "/api/issues/EX-9/comments", `{"text":"hello"}`)
	after := f.want(http.StatusOK, "POST", "/api/issues/EX-1/comments", `{"text":"looks good"}`)
	last := after["comments"].([]any)[1].(map[string]any)
	if last["text"] != "looks good" || last["who"] != "Sam" {
		t.Fatalf("comments after post = %v", after["comments"])
	}
	f.want(http.StatusNotFound, "GET", "/api/issues/EX-9", "")
}

func TestLANAddressNeedsTheFlagAndTheKey(t *testing.T) {
	for _, addr := range []string{"0.0.0.0:0", "[::]:0", "example.com:80"} {
		if validateAddr(addr, true) == nil {
			t.Errorf("--lan accepted %q", addr)
		}
	}
	if validateAddr("192.0.2.10:8080", false) == nil || validateAddr("192.0.2.10:8080", true) != nil {
		t.Fatal("a specific LAN address must be refused without --lan and accepted with it")
	}

	f := newFixture(t)
	bare := func(r *http.Request) { r.Header.Del("X-Factory-Token") }
	if f.srv.EntryURL() != f.srv.URL() {
		t.Fatal("a loopback server put its key in the URL")
	}
	f.srv.keyed = true
	f.want(http.StatusUnauthorized, "GET", "/", "", bare)
	f.want(http.StatusUnauthorized, "GET", "/?key=wrong", "", bare)
	if rec, _ := f.do("GET", "/?key="+f.srv.token, "", bare); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), f.srv.token) {
		t.Fatalf("keyed page = %d", rec.Code)
	}
	if !strings.HasSuffix(f.srv.EntryURL(), "?key="+f.srv.token) {
		t.Fatalf("entry URL = %q", f.srv.EntryURL())
	}
}
