// Package web serves the loopback-only browser UI from inside the coordinator process.
package web

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/subtle"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"io/fs"
	"log"
	"log/slog"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/commands"
	"github.com/jdschrack/code-factory/internal/design"
	"github.com/jdschrack/code-factory/internal/store"
	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/extension"
	gmhtml "github.com/yuin/goldmark/renderer/html"
)

//go:embed static
var staticFS embed.FS

const (
	DefaultAddr = "127.0.0.1:7420"
	maxBody     = 256 << 10
	csp         = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'"
)

var markdown = goldmark.New(goldmark.WithExtensions(extension.GFM), goldmark.WithRendererOptions(gmhtml.WithHardWraps()))
var codeFenceRE = regexp.MustCompile(`(?s)<pre><code class="language-([a-zA-Z0-9_+-]+)">(.*?)</code></pre>`)

// renderMarkdown returns HTML that is safe to insert into the page: goldmark omits raw HTML and unsafe link schemes by default.
func renderMarkdown(src string) string {
	var b bytes.Buffer
	if err := markdown.Convert([]byte(src), &b); err != nil {
		return "<p>" + html.EscapeString(src) + "</p>"
	}
	return codeFenceRE.ReplaceAllStringFunc(b.String(), func(match string) string {
		parts := codeFenceRE.FindStringSubmatch(match)
		if len(parts) != 3 {
			return match
		}
		highlighted, ok := highlightCodeBlock(parts[1], html.UnescapeString(parts[2]))
		if !ok {
			return match
		}
		return `<pre class="chroma"><code class="language-` + html.EscapeString(parts[1]) + `">` + highlighted + `</code></pre>`
	})
}

// Options configures the web server.
type Options struct {
	Addr string // loopback host:port; "" means DefaultAddr
	LAN  bool   // allow one non-loopback address; the page is then served only to a URL that carries the key
}

// Server is the HTTP + SSE front end over the coordinator's store and manager.
type Server struct {
	st     *store.Store
	mgr    *agents.Manager
	studio *design.Store
	terms  *termHub
	root   string
	token  string
	keyed  bool // the page itself needs ?key=<token>: off loopback, anyone on the network can ask for it
	index  []byte
	hosts  map[string]bool // Host / Origin values that mean "this server"
	url    string
	log    *slog.Logger
	logf   *os.File

	ln       net.Listener
	srv      *http.Server
	done     chan struct{}
	doneOnce sync.Once
}

// ValidateLoopbackAddr rejects any bind address that is not loopback.
func ValidateLoopbackAddr(addr string) error {
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		return fmt.Errorf("invalid web address %q: %w", addr, err)
	}
	if ip := net.ParseIP(host); host == "localhost" || (ip != nil && ip.IsLoopback()) {
		return nil
	}
	return fmt.Errorf("refusing to bind %q: the web UI only listens on loopback (127.0.0.1, ::1, localhost) because agents run without permission prompts; `factory serve --lan` allows one LAN address", addr)
}

// validateAddr allows a loopback address, or with lan one specific interface address: a wildcard cannot be checked against the Host header.
func validateAddr(addr string, lan bool) error {
	err := ValidateLoopbackAddr(addr)
	if err == nil || !lan {
		return err
	}
	host, _, splitErr := net.SplitHostPort(addr)
	if ip := net.ParseIP(host); splitErr != nil || ip == nil || ip.IsUnspecified() {
		return fmt.Errorf("refusing to bind %q: --lan needs one specific IP address, not a wildcard or a hostname", addr)
	}
	return nil
}

// NewServer validates the address, binds it, and creates this run's session token. Call Serve to start.
func NewServer(st *store.Store, mgr *agents.Manager, factoryRoot string, opts Options) (*Server, error) {
	if opts.Addr == "" {
		opts.Addr = DefaultAddr
	}
	if err := validateAddr(opts.Addr, opts.LAN); err != nil {
		return nil, err
	}
	ln, err := net.Listen("tcp", opts.Addr)
	if err != nil {
		return nil, err
	}
	// "localhost" is whatever the resolver says, so check what was actually bound.
	bound := ln.Addr().(*net.TCPAddr)
	if !bound.IP.IsLoopback() && !opts.LAN {
		ln.Close()
		return nil, fmt.Errorf("refusing to serve: %q resolved to non-loopback %s", opts.Addr, bound.IP)
	}
	tok := make([]byte, 32)
	if _, err := rand.Read(tok); err != nil {
		ln.Close()
		return nil, err
	}
	index, err := staticFS.ReadFile("static/index.html")
	if err != nil {
		ln.Close()
		return nil, err
	}

	port := strconv.Itoa(bound.Port)
	logger, logf := openWebLog(factoryRoot)
	s := &Server{
		log: logger, logf: logf,
		st: st, mgr: mgr, studio: design.NewStore(factoryRoot), terms: newTermHub(factoryRoot), root: factoryRoot, keyed: !bound.IP.IsLoopback(),
		token: hex.EncodeToString(tok),
		hosts: map[string]bool{"127.0.0.1:" + port: true, "localhost:" + port: true, "[::1]:" + port: true},
		url:   "http://" + net.JoinHostPort(bound.IP.String(), port) + "/",
		ln:    ln,
		done:  make(chan struct{}),
	}
	s.hosts[net.JoinHostPort(bound.IP.String(), port)] = true // e.g. 127.0.0.2: the advertised URL must work
	s.index = bytes.Replace(index, []byte("{{TOKEN}}"), []byte(s.token), 1)
	s.srv = &http.Server{
		Handler:           s.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
		ErrorLog:          log.New(io.Discard, "", 0), // server events go to web.log
	}
	s.srv.RegisterOnShutdown(s.closeDone) // Shutdown does not end SSE streams by itself
	return s, nil
}

func (s *Server) closeDone() { s.doneOnce.Do(func() { close(s.done) }) }

// URL is the exact address the browser should open, e.g. http://127.0.0.1:7420/.
func (s *Server) URL() string { return s.url }

// EntryURL is the address to open in a browser; off loopback it carries the key the page requires.
func (s *Server) EntryURL() string {
	if s.keyed {
		return s.url + "?key=" + s.token
	}
	return s.url
}

// Serve blocks until Shutdown.
func (s *Server) Serve() error {
	if err := s.srv.Serve(s.ln); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

// Shutdown ends SSE streams, waits for in-flight requests and closes the listener.
func (s *Server) Shutdown(ctx context.Context) error {
	s.closeDone()
	if s.terms != nil {
		s.terms.CloseAll()
	}
	err := s.srv.Shutdown(ctx)
	s.ln.Close()
	if s.logf != nil {
		s.logf.Close()
	}
	return err
}

const webLogCap = 1 << 20

// cappedWriter drops writes once the budget is spent; shortcut: no rotation, a full log needs a manual delete.
type cappedWriter struct {
	mu   sync.Mutex
	w    io.Writer
	left int64
}

func (c *cappedWriter) Write(p []byte) (int, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if int64(len(p)) > c.left {
		return len(p), nil
	}
	c.left -= int64(len(p))
	return c.w.Write(p)
}

// Operator-visible server events go to a JSON-lines file next to the database.
func openWebLog(factoryRoot string) (*slog.Logger, *os.File) {
	discard := slog.New(slog.NewJSONHandler(io.Discard, nil))
	if factoryRoot == "" {
		return discard, nil
	}
	root, err := os.OpenRoot(factoryRoot)
	if err != nil {
		return discard, nil
	}
	defer root.Close()
	if err := root.Mkdir(".factory", 0o755); err != nil && !errors.Is(err, fs.ErrExist) {
		return discard, nil
	}
	f, err := root.OpenFile(filepath.Join(".factory", "web.log"), os.O_APPEND|os.O_CREATE|os.O_WRONLY|syscall.O_NOFOLLOW|syscall.O_NONBLOCK, 0o600)
	if err != nil {
		return discard, nil
	}
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() {
		f.Close()
		return discard, nil
	}
	return slog.New(slog.NewJSONHandler(&cappedWriter{w: f, left: webLogCap - info.Size()}, nil)), f
}

// OpenBrowser opens url in the desktop's default browser.
func OpenBrowser(url string) error {
	name := "xdg-open"
	if runtime.GOOS == "darwin" {
		name = "open"
	}
	cmd := exec.Command(name, url)
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait()
	return nil
}

// Handler returns the full routed and guarded HTTP handler.
func (s *Server) Handler() http.Handler {
	static, _ := fs.Sub(staticFS, "static")
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", s.handleIndex)
	mux.Handle("GET /static/", http.StripPrefix("/static/", http.FileServerFS(static)))
	mux.HandleFunc("GET /healthz", s.handleHealth)
	mux.HandleFunc("GET /favicon.ico", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	mux.HandleFunc("GET /api/bootstrap", s.handleBootstrap)
	mux.HandleFunc("GET /api/channels", s.handleListChannels)
	mux.HandleFunc("POST /api/channels", s.handleCreateChannel)
	mux.HandleFunc("PATCH /api/channels/{id}/branch", s.handleBranch)
	mux.HandleFunc("POST /api/channels/{id}/archive", s.handleArchive)
	mux.HandleFunc("POST /api/channels/{id}/reset", s.handleReset)
	mux.HandleFunc("GET /api/channels/{id}/messages", s.handleListMessages)
	mux.HandleFunc("POST /api/channels/{id}/messages", s.handlePostMessage)
	mux.HandleFunc("POST /api/channels/{id}/uploads", s.handleUpload)
	mux.HandleFunc("GET /uploads/{id}/{name}", s.handleGetUpload)
	mux.HandleFunc("GET /chroma.css", s.handleChromaCSS)
	mux.HandleFunc("GET /api/changes", s.handleChanges)
	mux.HandleFunc("GET /api/changes/file", s.handleChangeFile)
	mux.HandleFunc("GET /api/issues", s.handleIssues)
	mux.HandleFunc("GET /api/issues/{key}", s.handleIssue)
	mux.HandleFunc("POST /api/issues/{key}/comments", s.handleIssueComment)
	mux.HandleFunc("POST /api/issues", s.handleCreateIssue)
	mux.HandleFunc("PATCH /api/issues/{key}", s.handleUpdateIssue)
	mux.HandleFunc("GET /api/memory", s.handleListMemory)
	mux.HandleFunc("POST /api/memory", s.handleCreateMemory)
	mux.HandleFunc("GET /api/memory/status", s.handleMemoryStatus)
	mux.HandleFunc("POST /api/memory/project", s.handleMemoryProject)
	mux.HandleFunc("POST /api/memory/rebuild", s.handleMemoryRebuild)
	mux.HandleFunc("POST /api/memory/compress", s.handleMemoryCompress)
	mux.HandleFunc("POST /api/memory/decay", s.handleMemoryDecay)
	mux.HandleFunc("POST /api/memory/grants/{grantId}/revoke", s.handleRevokeMemoryGrant)
	mux.HandleFunc("GET /api/memory/{id}", s.handleGetMemory)
	mux.HandleFunc("POST /api/memory/{id}/update", s.handleUpdateMemory)
	mux.HandleFunc("POST /api/memory/{id}/lifecycle", s.handleMemoryLifecycle)
	mux.HandleFunc("POST /api/memory/{id}/purge", s.handleMemoryPurge)
	mux.HandleFunc("POST /api/memory/{id}/supersede", s.handleMemorySupersede)
	mux.HandleFunc("GET /api/memory/{id}/grants", s.handleMemoryGrants)
	mux.HandleFunc("POST /api/memory/{id}/grants", s.handleCreateMemoryGrant)
	s.registerStudioRoutes(mux)
	s.registerConfigRoutes(mux)
	s.registerTerminalRoutes(mux)
	mux.HandleFunc("GET /api/agents", s.handleAgents)
	mux.HandleFunc("POST /api/agents/{id}/cancel", s.handleCancel)
	mux.HandleFunc("POST /api/agents/{id}/model", s.handleModel)
	mux.HandleFunc("POST /api/relay", s.handleRelay)
	mux.HandleFunc("GET /api/usage", s.handleUsage)
	mux.HandleFunc("GET /api/events", s.handleEvents)
	return s.guard(mux)
}

// guard is the trust boundary: any local web page can reach this port, and the API can start unsandboxed agents.
func (s *Server) guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Frame-Options", "DENY")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Content-Security-Policy", csp)

		// A DNS-rebinding page reaches us with its own hostname in Host; it must not be handed the token.
		if !s.hosts[r.Host] {
			writeErr(w, http.StatusForbidden, "unexpected Host header")
			return
		}
		if strings.HasPrefix(r.URL.Path, "/api/") {
			tok := r.Header.Get("X-Factory-Token")
			if tok == "" && r.URL.Path == "/api/events" {
				tok = r.URL.Query().Get("token") // EventSource cannot set headers
			}
			if subtle.ConstantTimeCompare([]byte(tok), []byte(s.token)) != 1 {
				writeErr(w, http.StatusUnauthorized, "missing or invalid X-Factory-Token")
				return
			}
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			if o := r.Header.Get("Origin"); o != "" && !s.hosts[strings.TrimPrefix(o, "http://")] {
				writeErr(w, http.StatusForbidden, "cross-origin request refused")
				return
			}
			if r.Method != http.MethodDelete {
				if ct, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); ct != "application/json" {
					writeErr(w, http.StatusUnsupportedMediaType, "Content-Type must be application/json")
					return
				}
			}
			limit := int64(maxBody)
			if strings.HasPrefix(r.URL.Path, "/api/studio/") || strings.HasPrefix(r.URL.Path, "/api/config") {
				limit = maxStudioBody
			}
			if strings.HasPrefix(r.URL.Path, "/api/channels/") && strings.HasSuffix(r.URL.Path, "/uploads") {
				limit = maxUploadBody
			}
			r.Body = http.MaxBytesReader(w, r.Body, limit)
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// decode reads a JSON body into v, answering 400/413 itself when it cannot.
func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		status := http.StatusBadRequest
		if _, tooBig := errors.AsType[*http.MaxBytesError](err); tooBig {
			status = http.StatusRequestEntityTooLarge
		}
		writeErr(w, status, "invalid JSON body: "+err.Error())
		return false
	}
	return true
}

// channel resolves {id} to an open channel, answering 404 itself when there is none.
func (s *Server) channel(w http.ResponseWriter, r *http.Request) (store.Channel, bool) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	chs, err := s.st.ListChannels()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return store.Channel{}, false
	}
	for _, ch := range chs {
		if ch.ID == id {
			return ch, true
		}
	}
	writeErr(w, http.StatusNotFound, "no open channel with that id")
	return store.Channel{}, false
}

func (s *Server) handleIndex(w http.ResponseWriter, r *http.Request) {
	if s.keyed && subtle.ConstantTimeCompare([]byte(r.URL.Query().Get("key")), []byte(s.token)) != 1 {
		writeErr(w, http.StatusUnauthorized, "open the URL that `factory serve` printed: it carries this run's key")
		return
	}
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = w.Write(s.index)
}

func (s *Server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "pid": os.Getpid()})
}

type agentView struct {
	Meta     agents.AgentMeta `json:"meta"`
	Snapshot agents.Snapshot  `json:"snapshot"`
}

func (s *Server) agentsState() (map[string]any, error) {
	views := make([]agentView, len(agents.AllAgents))
	for i, id := range agents.AllAgents {
		views[i] = agentView{Meta: agents.Registry[id], Snapshot: s.mgr.Snapshot(id)}
	}
	runs, err := s.st.RecentRuns(50)
	if err != nil {
		return nil, err
	}
	on, hops := s.mgr.RelayConfig()
	return map[string]any{
		"agents": views,
		"models": agents.Models,
		"relay":  map[string]any{"enabled": on, "max_hops": hops},
		"runs":   runs,
	}, nil
}

func (s *Server) handleBootstrap(w http.ResponseWriter, _ *http.Request) {
	out, err := s.agentsState()
	if err == nil {
		out["channels"], err = s.st.ListChannels()
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	out["project"] = agents.Project
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) handleListChannels(w http.ResponseWriter, _ *http.Request) {
	chs, err := s.st.ListChannels()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"channels": chs})
}

func (s *Server) handleCreateChannel(w http.ResponseWriter, r *http.Request) {
	var in struct{ Name, Branch string }
	if !decode(w, r, &in) {
		return
	}
	ch, err := commands.NewChannel(s.st, s.mgr, in.Name, in.Branch)
	if errors.Is(err, store.ErrInvalidChannel) {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"channel": ch})
}

func (s *Server) handleBranch(w http.ResponseWriter, r *http.Request) {
	var in struct{ Branch string }
	if !decode(w, r, &in) {
		return
	}
	ch, ok := s.channel(w, r)
	if !ok {
		return
	}
	branch, err := commands.SetBranch(s.st, s.mgr, ch.ID, in.Branch)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	ch.Branch = branch
	writeJSON(w, http.StatusOK, map[string]any{"channel": ch})
}

func (s *Server) handleArchive(w http.ResponseWriter, r *http.Request) {
	ch, ok := s.channel(w, r)
	if !ok {
		return
	}
	switch err := commands.Close(s.st, s.mgr, ch); {
	case errors.Is(err, commands.ErrGeneralChannel):
		writeErr(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, commands.ErrAgentsRunning):
		writeErr(w, http.StatusConflict, err.Error())
	case err != nil:
		writeErr(w, http.StatusInternalServerError, err.Error())
	default:
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	}
}

func (s *Server) handleReset(w http.ResponseWriter, r *http.Request) {
	var in struct{ Agent string }
	if !decode(w, r, &in) {
		return
	}
	ch, ok := s.channel(w, r)
	if !ok {
		return
	}
	switch _, err := commands.Reset(s.st, ch.ID, in.Agent); {
	case errors.Is(err, commands.ErrUnknownAgent):
		writeErr(w, http.StatusBadRequest, err.Error())
	case err != nil:
		writeErr(w, http.StatusInternalServerError, err.Error())
	default:
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	}
}

func (s *Server) handleListMessages(w http.ResponseWriter, r *http.Request) {
	ch, ok := s.channel(w, r)
	if !ok {
		return
	}
	q := r.URL.Query()
	limit, _ := strconv.Atoi(q.Get("limit"))
	afterID, _ := strconv.ParseInt(q.Get("after_id"), 10, 64)
	var msgs []store.Message
	var err error
	if afterID > 0 {
		msgs, err = s.st.ListMessagesSince(ch.ID, afterID)
	} else {
		msgs, err = s.st.ListMessages(ch.ID, limit) // limit <= 0 means the store default of 200
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	type messageView struct {
		store.Message
		HTML string `json:"html"`
	}
	views := make([]messageView, len(msgs))
	links := s.uploadLinks()
	for i, m := range msgs {
		views[i] = messageView{m, links(renderMarkdown(m.Body))}
	}
	writeJSON(w, http.StatusOK, map[string]any{"messages": views})
}

func (s *Server) handlePostMessage(w http.ResponseWriter, r *http.Request) {
	var in struct{ Body string }
	if !decode(w, r, &in) {
		return
	}
	ch, ok := s.channel(w, r)
	if !ok {
		return
	}
	body := strings.TrimSpace(in.Body)
	if body == "" {
		writeErr(w, http.StatusBadRequest, "message body must not be empty")
		return
	}
	if strings.HasPrefix(body, "/") {
		writeJSON(w, http.StatusOK, map[string]any{
			"kind":           "command",
			"command_result": commands.Execute(s.st, s.mgr, ch, body),
		})
		return
	}
	msg, woken, err := s.mgr.EnqueueHumanMessage(ch.ID, body)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"kind": "message", "message": msg, "woken": woken})
}

func (s *Server) handleIssues(w http.ResponseWriter, _ *http.Request) {
	issues, err := s.st.ListIssues()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"space": agents.IssueKey, "columns": agents.Statuses, "issues": issues,
		"types": store.IssueTypes, "priorities": store.Priorities,
	})
}

func (s *Server) issueErr(w http.ResponseWriter, err error) {
	code := http.StatusBadRequest
	if errors.Is(err, store.ErrNoIssue) {
		code = http.StatusNotFound
	}
	writeErr(w, code, err.Error())
}

func (s *Server) writeIssue(w http.ResponseWriter, key string) {
	issue, err := s.st.GetIssue(key)
	if err != nil {
		s.issueErr(w, err)
		return
	}
	comments, err := s.st.IssueComments(issue.Key)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	links, err := s.st.IssueLinks(issue.Key)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	all, err := s.st.ListIssues()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"issue": issue, "html": renderMarkdown(issue.Description), "comments": comments, "links": links,
		"children": slices.DeleteFunc(all, func(i store.Issue) bool { return i.Parent != issue.Key }),
	})
}

func (s *Server) handleIssue(w http.ResponseWriter, r *http.Request) {
	s.writeIssue(w, r.PathValue("key"))
}

func (s *Server) handleIssueComment(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Text string `json:"text"`
	}
	if !decode(w, r, &in) {
		return
	}
	if err := s.st.CommentIssue(r.PathValue("key"), agents.Sponsor, in.Text); err != nil {
		s.issueErr(w, err)
		return
	}
	s.writeIssue(w, r.PathValue("key"))
}

func validStatus(status string) error {
	if !slices.Contains(agents.Statuses, status) {
		return fmt.Errorf("status must be one of: %s", strings.Join(agents.Statuses, ", "))
	}
	return nil
}

func (s *Server) handleCreateIssue(w http.ResponseWriter, r *http.Request) {
	var in store.Issue
	if !decode(w, r, &in) {
		return
	}
	if in.Status == "" {
		in.Status = agents.Statuses[0]
	}
	err := validStatus(in.Status)
	if err == nil {
		in, err = s.st.CreateIssue(agents.IssueKey, in, agents.Sponsor)
	}
	if err != nil {
		s.issueErr(w, err)
		return
	}
	s.writeIssue(w, in.Key)
}

// handleUpdateIssue sets the given fields; "before" re-ranks the issue above that key ("" is the bottom).
func (s *Server) handleUpdateIssue(w http.ResponseWriter, r *http.Request) {
	var set map[string]string
	if !decode(w, r, &set) {
		return
	}
	key := r.PathValue("key")
	before, rerank := set["before"]
	delete(set, "before")
	var err error
	if status, ok := set["status"]; ok {
		err = validStatus(status)
	}
	if err == nil && len(set) > 0 {
		_, err = s.st.UpdateIssue(key, set, agents.Sponsor)
	}
	if err == nil && rerank {
		err = s.st.RankIssue(key, before)
	}
	if err != nil {
		s.issueErr(w, err)
		return
	}
	s.writeIssue(w, key)
}

func (s *Server) handleAgents(w http.ResponseWriter, _ *http.Request) {
	out, err := s.agentsState()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) handleCancel(w http.ResponseWriter, r *http.Request) {
	target := r.PathValue("id")
	if target == "all" {
		writeJSON(w, http.StatusOK, map[string]any{"canceled": s.mgr.CancelAll(0)})
	} else if id, ok := agents.ParseAgentID(target); ok {
		writeJSON(w, http.StatusOK, map[string]any{"canceled": s.mgr.Cancel(id, 0)})
	} else {
		writeErr(w, http.StatusNotFound, commands.ErrUnknownAgent.Error())
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventSnapshot}) // a drained queue changes no worker state by itself
}

func (s *Server) handleModel(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Model string `json:"model"`
	}
	if !decode(w, r, &in) {
		return
	}
	id, ok := agents.ParseAgentID(r.PathValue("id"))
	if !ok {
		writeErr(w, http.StatusNotFound, commands.ErrUnknownAgent.Error())
		return
	}
	if err := s.mgr.SetModel(id, in.Model); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"model": in.Model})
}

func (s *Server) handleRelay(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Enabled bool `json:"enabled"`
		MaxHops int  `json:"max_hops"`
	}
	if !decode(w, r, &in) {
		return
	}
	if err := commands.SetRelay(s.mgr, in.Enabled, in.MaxHops); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"enabled": in.Enabled, "max_hops": in.MaxHops})
}

func (s *Server) handleUsage(w http.ResponseWriter, r *http.Request) {
	type entry struct {
		Limits []agents.Limit `json:"limits"`
		Notes  []string       `json:"notes"`
		Error  string         `json:"error"`
	}
	out := make(map[agents.AgentID]entry, len(agents.AllAgents))
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, id := range agents.AllAgents {
		wg.Go(func() {
			ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
			defer cancel()
			e := entry{}
			text, err := agents.Usage(ctx, id)
			if e.Limits, e.Notes = agents.ParseLimits(text); err != nil {
				e.Error = err.Error()
			}
			mu.Lock()
			out[id] = e
			mu.Unlock()
		})
	}
	wg.Wait()
	writeJSON(w, http.StatusOK, map[string]any{"usage": out})
}

// handleEvents streams change notifications; the browser refetches what it needs over the REST endpoints.
func (s *Server) handleEvents(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		writeErr(w, http.StatusInternalServerError, "streaming unsupported")
		return
	}
	events, unsubscribe := s.mgr.Subscribe()
	defer unsubscribe()
	// Baseline before the client is told it is connected, so a CLI post right after is seen as a change.
	baseline, err := s.st.ListChannels()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	last := make(map[int64]store.Channel, len(baseline))
	for _, ch := range baseline {
		last[ch.ID] = ch
	}
	lastMemEvent, _ := s.st.LatestMemoryEventID()

	w.Header().Set("Content-Type", "text/event-stream")
	send := func(ev agents.Event) {
		data, _ := json.Marshal(ev)
		fmt.Fprintf(w, "event: %s\ndata: %s\n\n", ev.Kind, data)
		fl.Flush()
	}
	fmt.Fprint(w, ": connected\n\n")
	fl.Flush()

	poll := time.NewTicker(time.Second)
	defer poll.Stop()
	designPoll := time.NewTicker(300 * time.Millisecond)
	defer designPoll.Stop()
	lastDesignFP := s.studio.Fingerprint()
	keepalive := time.NewTicker(15 * time.Second)
	defer keepalive.Stop()

	for {
		select {
		case <-r.Context().Done():
			return
		case <-s.done:
			return
		case ev := <-events:
			if ev.Kind == agents.EventDesignChanged {
				lastDesignFP = s.studio.Fingerprint()
			}
			send(ev)
		case <-keepalive.C:
			fmt.Fprint(w, ": keepalive\n\n")
			fl.Flush()
		case <-designPoll.C:
			if fp := s.studio.Fingerprint(); fp != lastDesignFP {
				lastDesignFP = fp
				send(agents.Event{Kind: agents.EventDesignChanged})
			}
		case <-poll.C:
			// `factory post` and agents write SQLite directly, so diff the channel list to see them.
			chs, err := s.st.ListChannels()
			if err != nil {
				continue
			}
			cur := make(map[int64]store.Channel, len(chs))
			changed := len(chs) != len(last)
			for _, ch := range chs {
				cur[ch.ID] = ch
				// Checked independently: a branch edit and a post can land in the same second.
				prev, seen := last[ch.ID]
				if !seen || prev.Branch != ch.Branch {
					changed = true
				}
				if seen && prev.MessageCount != ch.MessageCount {
					send(agents.Event{Kind: agents.EventMessagePosted, ChannelID: ch.ID})
				}
			}
			if changed {
				send(agents.Event{Kind: agents.EventChannelsChanged})
			}
			last = cur
			if latestMem, err := s.st.LatestMemoryEventID(); err == nil && latestMem > lastMemEvent {
				lastMemEvent = latestMem
				send(agents.Event{Kind: agents.EventMemoryChanged})
			}
		}
	}
}
