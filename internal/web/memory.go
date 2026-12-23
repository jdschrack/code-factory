package web

import (
	"errors"
	"net/http"
	"strings"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

func (s *Server) memoryErr(w http.ResponseWriter, err error) {
	status := http.StatusBadRequest
	if errors.Is(err, store.ErrNoMemory) {
		status = http.StatusNotFound
	}
	writeErr(w, status, err.Error())
}

func (s *Server) handleListMemory(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	mq := store.MemoryQuery{
		Query:          strings.TrimSpace(q.Get("q")),
		Status:         strings.TrimSpace(q.Get("status")),
		PathPrefix:     strings.TrimSpace(q.Get("path")),
		IncludeHistory: q.Get("history") == "1" || q.Get("history") == "true",
		Limit:          200,
	}
	if sc := strings.TrimSpace(q.Get("scope")); sc != "" {
		mq.Scopes = []string{sc}
	}
	if k := strings.TrimSpace(q.Get("kind")); k != "" {
		mq.Kinds = []string{k}
	}
	items, err := s.st.QueryMemories(mq)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	scopes := []string{"project"}
	for _, slot := range agents.Slots() {
		scopes = append(scopes, "repo:"+slot)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"memories": items,
		"kinds":    []string{"reuse", "ruling", "pitfall", "decision"},
		"scopes":   scopes,
	})
}

func (s *Server) handleGetMemory(w http.ResponseWriter, r *http.Request) {
	ev, err := s.st.GetMemory(r.PathValue("id"), true)
	if err != nil {
		s.memoryErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"memory": ev,
		"html":   renderMarkdown(ev.Body),
	})
}

func (s *Server) handleCreateMemory(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Kind       string `json:"kind"`
		Scope      string `json:"scope"`
		PathPrefix string `json:"path_prefix"`
		Title      string `json:"title"`
		Summary    string `json:"summary"`
		Body       string `json:"body"`
		IssueKey   string `json:"issue_key"`
	}
	if !decode(w, r, &in) {
		return
	}
	ev, err := s.st.RecordMemory(store.MemoryInput{
		Kind:       in.Kind,
		Scope:      in.Scope,
		PathPrefix: in.PathPrefix,
		Title:      in.Title,
		Summary:    in.Summary,
		Body:       in.Body,
		Actor:      agents.Sponsor,
		IssueKey:   in.IssueKey,
	})
	if err != nil {
		s.memoryErr(w, err)
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	writeJSON(w, http.StatusCreated, map[string]any{
		"memory": ev,
		"html":   renderMarkdown(ev.Body),
	})
}

func (s *Server) handleMemoryLifecycle(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Action string `json:"action"`
		Reason string `json:"reason"`
	}
	if !decode(w, r, &in) {
		return
	}
	if _, err := s.st.SetMemoryLifecycle(r.PathValue("id"), in.Action, agents.Sponsor, in.Reason); err != nil {
		s.memoryErr(w, err)
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	ev, err := s.st.GetMemory(r.PathValue("id"), true)
	if err != nil {
		s.memoryErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"memory": ev,
		"html":   renderMarkdown(ev.Body),
	})
}

func (s *Server) handleMemorySupersede(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Title      string `json:"title"`
		Summary    string `json:"summary"`
		Body       string `json:"body"`
		Scope      string `json:"scope"`
		Kind       string `json:"kind"`
		PathPrefix string `json:"path_prefix"`
		Reason     string `json:"reason"`
	}
	if !decode(w, r, &in) {
		return
	}
	ev, err := s.st.SupersedeMemory(r.PathValue("id"), store.MemoryInput{
		Kind:       in.Kind,
		Scope:      in.Scope,
		PathPrefix: in.PathPrefix,
		Title:      in.Title,
		Summary:    in.Summary,
		Body:       in.Body,
		Actor:      agents.Sponsor,
	}, in.Reason)
	if err != nil {
		s.memoryErr(w, err)
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	writeJSON(w, http.StatusCreated, map[string]any{
		"memory": ev,
		"html":   renderMarkdown(ev.Body),
	})
}

func (s *Server) handleMemoryRebuild(w http.ResponseWriter, _ *http.Request) {
	n, err := s.st.RebuildMemoryIndex()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	writeJSON(w, http.StatusOK, map[string]any{"indexed": n})
}
