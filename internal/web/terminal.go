package web

import (
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
)

const (
	termHistoryCap  = 256 << 10
	maxTermSessions = 16
)

var (
	errTermNotFound = errors.New("terminal session not found")
	errTermExited   = errors.New("terminal session has exited")
	errTermLimit    = errors.New("maximum active terminal sessions reached")
)

type termDirOption struct {
	Label string `json:"label"`
	Path  string `json:"path"`
}

type termSessionView struct {
	ID        string `json:"id"`
	Label     string `json:"label"`
	Cwd       string `json:"cwd"`
	Shell     string `json:"shell"`
	Cols      uint16 `json:"cols"`
	Rows      uint16 `json:"rows"`
	PID       int    `json:"pid"`
	Exited    bool   `json:"exited"`
	ExitCode  int    `json:"exit_code"`
	CreatedAt string `json:"created_at"`
	Offset    uint64 `json:"offset"`
}

type termSession struct {
	id        string
	label     string
	cwd       string
	shell     string
	createdAt string

	ptmx *os.File
	cmd  *exec.Cmd
	wmu  sync.Mutex

	mu         sync.Mutex
	cols, rows uint16
	buf        []byte
	baseOffset uint64
	notify     chan struct{}
	exited     bool
	exitCode   int
	closed     bool
}

func (ts *termSession) broadcastLocked() {
	close(ts.notify)
	ts.notify = make(chan struct{})
}

func (ts *termSession) view() termSessionView {
	ts.mu.Lock()
	defer ts.mu.Unlock()
	pid := 0
	if ts.cmd != nil && ts.cmd.Process != nil {
		pid = ts.cmd.Process.Pid
	}
	return termSessionView{
		ID:        ts.id,
		Label:     ts.label,
		Cwd:       ts.cwd,
		Shell:     ts.shell,
		Cols:      ts.cols,
		Rows:      ts.rows,
		PID:       pid,
		Exited:    ts.exited,
		ExitCode:  ts.exitCode,
		CreatedAt: ts.createdAt,
		Offset:    ts.baseOffset + uint64(len(ts.buf)),
	}
}

func (ts *termSession) readLoop() {
	tmp := make([]byte, 16<<10)
	for {
		n, err := ts.ptmx.Read(tmp)
		if n > 0 {
			ts.mu.Lock()
			ts.buf = append(ts.buf, tmp[:n]...)
			if len(ts.buf) > termHistoryCap {
				drop := len(ts.buf) - termHistoryCap
				copy(ts.buf, ts.buf[drop:])
				ts.buf = ts.buf[:termHistoryCap]
				ts.baseOffset += uint64(drop)
			}
			ts.broadcastLocked()
			ts.mu.Unlock()
		}
		if err != nil {
			// Linux returns EIO on the master fd once every slave fd closes.
			if !errors.Is(err, io.EOF) && !errors.Is(err, os.ErrClosed) && !errors.Is(err, syscall.EIO) {
				_ = err
			}
			return
		}
	}
}

func (ts *termSession) waitLoop() {
	err := ts.cmd.Wait()
	code := 0
	if err != nil {
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			code = exitErr.ExitCode()
		} else {
			code = -1
		}
	}
	ts.mu.Lock()
	ts.exited = true
	ts.exitCode = code
	ptmx := ts.ptmx
	ts.broadcastLocked()
	ts.mu.Unlock()
	if ptmx != nil {
		_ = ptmx.Close()
	}
}

func (ts *termSession) writeInput(data []byte) error {
	if len(data) == 0 {
		return nil
	}
	ts.mu.Lock()
	exited := ts.exited || ts.closed
	ptmx := ts.ptmx
	ts.mu.Unlock()
	if exited || ptmx == nil {
		return errTermExited
	}
	ts.wmu.Lock()
	defer ts.wmu.Unlock()
	_, err := ptmx.Write(data)
	if errors.Is(err, os.ErrClosed) || errors.Is(err, syscall.EIO) {
		return errTermExited
	}
	return err
}

func (ts *termSession) resize(cols, rows uint16) error {
	ts.mu.Lock()
	defer ts.mu.Unlock()
	if ts.exited || ts.closed || ts.ptmx == nil {
		return errTermExited
	}
	ts.cols = cols
	ts.rows = rows
	return setPTYSize(ts.ptmx, cols, rows)
}

func (ts *termSession) close() {
	ts.mu.Lock()
	if ts.closed {
		ts.mu.Unlock()
		return
	}
	ts.closed = true
	ptmx := ts.ptmx
	var pid int
	if ts.cmd != nil && ts.cmd.Process != nil && !ts.exited {
		pid = ts.cmd.Process.Pid
	}
	ts.broadcastLocked()
	ts.mu.Unlock()

	if pid > 0 {
		_ = syscall.Kill(-pid, syscall.SIGHUP)
		_ = syscall.Kill(-pid, syscall.SIGKILL)
	}
	if ptmx != nil {
		_ = ptmx.Close()
	}
}

type termHub struct {
	root string

	mu       sync.Mutex
	seq      int
	order    []string
	sessions map[string]*termSession
	shutting bool
}

func newTermHub(root string) *termHub {
	return &termHub{
		root:     root,
		sessions: make(map[string]*termSession),
	}
}

func defaultShell() string {
	if sh := strings.TrimSpace(os.Getenv("SHELL")); sh != "" {
		if path, err := exec.LookPath(sh); err == nil {
			return path
		}
	}
	for _, cand := range []string{"/bin/bash", "/bin/zsh", "/bin/sh", "sh"} {
		if path, err := exec.LookPath(cand); err == nil {
			return path
		}
	}
	return "/bin/sh"
}

func clampTermSize(cols, rows int) (uint16, uint16) {
	if cols <= 0 {
		cols = 80
	}
	if rows <= 0 {
		rows = 24
	}
	return uint16(min(max(cols, 2), 500)), uint16(min(max(rows, 1), 300))
}

func termEnviron() []string {
	raw := os.Environ()
	env := make([]string, 0, len(raw)+2)
	for _, kv := range raw {
		if strings.HasPrefix(kv, "TERM=") || strings.HasPrefix(kv, "COLORTERM=") || strings.HasPrefix(kv, "NO_COLOR=") {
			continue
		}
		env = append(env, kv)
	}
	return append(env, "TERM=xterm-256color", "COLORTERM=truecolor")
}

func (h *termHub) defaultDir() string {
	if h.root != "" {
		if info, err := os.Stat(h.root); err == nil && info.IsDir() {
			return h.root
		}
	}
	if wd, err := os.Getwd(); err == nil {
		return wd
	}
	return "."
}

func (h *termHub) create(cwd, shell string, cols, rows int) (*termSession, error) {
	c, r := clampTermSize(cols, rows)
	if cwd == "" {
		cwd = h.defaultDir()
	} else if !filepath.IsAbs(cwd) {
		cwd = filepath.Join(h.defaultDir(), cwd)
	}
	cwd = filepath.Clean(cwd)
	if info, err := os.Stat(cwd); err != nil || !info.IsDir() {
		return nil, fmt.Errorf("working directory %q does not exist", cwd)
	}
	if shell == "" {
		shell = defaultShell()
	} else {
		resolved, err := exec.LookPath(shell)
		if err != nil {
			return nil, fmt.Errorf("shell %q not found: %w", shell, err)
		}
		shell = resolved
	}

	h.mu.Lock()
	if h.shutting {
		h.mu.Unlock()
		return nil, errors.New("server is shutting down")
	}
	active := 0
	for _, id := range h.order {
		s := h.sessions[id]
		s.mu.Lock()
		running := !s.exited && !s.closed
		s.mu.Unlock()
		if running {
			active++
		}
	}
	if active >= maxTermSessions {
		h.mu.Unlock()
		return nil, errTermLimit
	}
	h.seq++
	num := h.seq
	h.mu.Unlock()

	ptmx, tty, err := openPTY(c, r)
	if err != nil {
		return nil, fmt.Errorf("open pty: %w", err)
	}
	cmd := exec.Command(shell)
	cmd.Dir = cwd
	cmd.Env = termEnviron()
	cmd.Stdin = tty
	cmd.Stdout = tty
	cmd.Stderr = tty
	cmd.SysProcAttr = &syscall.SysProcAttr{
		Setsid:  true,
		Setctty: true,
		Ctty:    0,
	}
	if err := cmd.Start(); err != nil {
		_ = tty.Close()
		_ = ptmx.Close()
		return nil, fmt.Errorf("start shell %s: %w", shell, err)
	}
	_ = tty.Close()

	id := fmt.Sprintf("term-%d", num)
	sess := &termSession{
		id:        id,
		label:     fmt.Sprintf("%s %d", filepath.Base(shell), num),
		cwd:       cwd,
		shell:     shell,
		createdAt: time.Now().Format("15:04:05"),
		ptmx:      ptmx,
		cmd:       cmd,
		cols:      c,
		rows:      r,
		notify:    make(chan struct{}),
	}

	h.mu.Lock()
	if h.shutting {
		h.mu.Unlock()
		sess.close()
		return nil, errors.New("server is shutting down")
	}
	h.order = append(h.order, id)
	h.sessions[id] = sess
	// Prune excess exited sessions if the list grows beyond twice maxTermSessions.
	for len(h.order) > maxTermSessions*2 {
		pruned := false
		for i, oid := range h.order {
			osess := h.sessions[oid]
			osess.mu.Lock()
			done := osess.exited || osess.closed
			osess.mu.Unlock()
			if done {
				osess.close()
				delete(h.sessions, oid)
				h.order = slices.Delete(h.order, i, i+1)
				pruned = true
				break
			}
		}
		if !pruned {
			break
		}
	}
	h.mu.Unlock()

	go sess.readLoop()
	go sess.waitLoop()
	return sess, nil
}

func (h *termHub) get(id string) (*termSession, bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	s, ok := h.sessions[id]
	return s, ok
}

func (h *termHub) list() []termSessionView {
	h.mu.Lock()
	list := make([]*termSession, 0, len(h.order))
	for _, id := range h.order {
		if s, ok := h.sessions[id]; ok {
			list = append(list, s)
		}
	}
	h.mu.Unlock()

	views := make([]termSessionView, len(list))
	for i, s := range list {
		views[i] = s.view()
	}
	return views
}

func (h *termHub) remove(id string) bool {
	h.mu.Lock()
	s, ok := h.sessions[id]
	if ok {
		delete(h.sessions, id)
		h.order = slices.DeleteFunc(h.order, func(x string) bool { return x == id })
	}
	h.mu.Unlock()
	if ok {
		s.close()
	}
	return ok
}

func (h *termHub) CloseAll() {
	h.mu.Lock()
	h.shutting = true
	all := make([]*termSession, 0, len(h.sessions))
	for _, s := range h.sessions {
		all = append(all, s)
	}
	h.sessions = make(map[string]*termSession)
	h.order = nil
	h.mu.Unlock()

	for _, s := range all {
		s.close()
	}
}

func (s *Server) registerTerminalRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/terminal", s.handleListTerminals)
	mux.HandleFunc("POST /api/terminal", s.handleCreateTerminal)
	mux.HandleFunc("GET /api/terminal/{id}/stream", s.handleTerminalStream)
	mux.HandleFunc("POST /api/terminal/{id}/input", s.handleTerminalInput)
	mux.HandleFunc("POST /api/terminal/{id}/resize", s.handleTerminalResize)
	mux.HandleFunc("DELETE /api/terminal/{id}", s.handleDeleteTerminal)
}

func (s *Server) terminalDirs() []termDirOption {
	root := s.terms.defaultDir()
	seen := map[string]bool{root: true}
	dirs := []termDirOption{{Label: "factory root", Path: root}}

	for _, repo := range agents.CurrentConfig().Repos {
		p := repo.Path
		if !filepath.IsAbs(p) {
			p = filepath.Join(root, p)
		}
		p = filepath.Clean(p)
		if info, err := os.Stat(p); err == nil && info.IsDir() && !seen[p] {
			seen[p] = true
			dirs = append(dirs, termDirOption{Label: "repo:" + repo.Slot, Path: p})
		}
	}
	for _, wt := range s.changeRepos() {
		p := filepath.Clean(s.changeDir(wt))
		if info, err := os.Stat(p); err == nil && info.IsDir() && !seen[p] {
			seen[p] = true
			dirs = append(dirs, termDirOption{Label: "worktree:" + wt, Path: p})
		}
	}
	return dirs
}

func (s *Server) handleListTerminals(w http.ResponseWriter, _ *http.Request) {
	hostname, _ := os.Hostname()
	writeJSON(w, http.StatusOK, map[string]any{
		"sessions": s.terms.list(),
		"cwd":      s.terms.defaultDir(),
		"shell":    defaultShell(),
		"hostname": hostname,
		"dirs":     s.terminalDirs(),
	})
}

func (s *Server) handleCreateTerminal(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Cwd   string `json:"cwd"`
		Cols  int    `json:"cols"`
		Rows  int    `json:"rows"`
		Label string `json:"label"`
	}
	if !decode(w, r, &in) {
		return
	}
	sess, err := s.terms.create(strings.TrimSpace(in.Cwd), "", in.Cols, in.Rows)
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, errTermLimit) {
			status = http.StatusConflict
		}
		writeErr(w, status, err.Error())
		return
	}
	if lbl := strings.TrimSpace(in.Label); lbl != "" {
		sess.mu.Lock()
		sess.label = lbl
		sess.mu.Unlock()
	}
	writeJSON(w, http.StatusOK, map[string]any{"session": sess.view()})
}

func (s *Server) handleTerminalInput(w http.ResponseWriter, r *http.Request) {
	sess, ok := s.terms.get(r.PathValue("id"))
	if !ok {
		writeErr(w, http.StatusNotFound, errTermNotFound.Error())
		return
	}
	var in struct {
		Data    string `json:"data"`
		DataB64 string `json:"data_b64"`
	}
	if !decode(w, r, &in) {
		return
	}
	var raw []byte
	if in.DataB64 != "" {
		var err error
		raw, err = base64.StdEncoding.DecodeString(in.DataB64)
		if err != nil {
			writeErr(w, http.StatusBadRequest, "invalid base64 input: "+err.Error())
			return
		}
	} else {
		raw = []byte(in.Data)
	}
	if err := sess.writeInput(raw); err != nil {
		if errors.Is(err, errTermExited) {
			writeErr(w, http.StatusConflict, err.Error())
			return
		}
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleTerminalResize(w http.ResponseWriter, r *http.Request) {
	sess, ok := s.terms.get(r.PathValue("id"))
	if !ok {
		writeErr(w, http.StatusNotFound, errTermNotFound.Error())
		return
	}
	var in struct {
		Cols int `json:"cols"`
		Rows int `json:"rows"`
	}
	if !decode(w, r, &in) {
		return
	}
	c, rw := clampTermSize(in.Cols, in.Rows)
	if err := sess.resize(c, rw); err != nil {
		if errors.Is(err, errTermExited) {
			writeJSON(w, http.StatusOK, map[string]any{"ok": false, "exited": true})
			return
		}
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"cols": c, "rows": rw})
}

func (s *Server) handleDeleteTerminal(w http.ResponseWriter, r *http.Request) {
	if !s.terms.remove(r.PathValue("id")) {
		writeErr(w, http.StatusNotFound, errTermNotFound.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleTerminalStream(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		writeErr(w, http.StatusInternalServerError, "streaming unsupported")
		return
	}
	sess, ok := s.terms.get(r.PathValue("id"))
	if !ok {
		writeErr(w, http.StatusNotFound, errTermNotFound.Error())
		return
	}

	var reqOffset uint64
	hasOffset := false
	if raw := r.URL.Query().Get("offset"); raw != "" {
		if parsed, err := strconv.ParseUint(raw, 10, 64); err == nil {
			reqOffset = parsed
			hasOffset = true
		}
	}

	sess.mu.Lock()
	cursor := sess.baseOffset
	total := sess.baseOffset + uint64(len(sess.buf))
	if hasOffset {
		cursor = min(max(reqOffset, sess.baseOffset), total)
	}
	sess.mu.Unlock()

	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("X-Term-Offset", strconv.FormatUint(cursor, 10))
	w.WriteHeader(http.StatusOK)
	fl.Flush()

	for {
		sess.mu.Lock()
		if cursor < sess.baseOffset {
			cursor = sess.baseOffset
		}
		total = sess.baseOffset + uint64(len(sess.buf))
		var chunk []byte
		if cursor < total {
			start := int(cursor - sess.baseOffset)
			chunk = append([]byte(nil), sess.buf[start:]...)
			cursor = total
		}
		done := (sess.exited || sess.closed) && cursor == total
		waitCh := sess.notify
		sess.mu.Unlock()

		if len(chunk) > 0 {
			if _, err := w.Write(chunk); err != nil {
				return
			}
			fl.Flush()
		}
		if done {
			return
		}

		select {
		case <-waitCh:
		case <-r.Context().Done():
			return
		case <-s.done:
			return
		}
	}
}
