package web

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

func (s *Server) memoryErr(w http.ResponseWriter, err error) {
	status := http.StatusBadRequest
	if errors.Is(err, store.ErrNoMemory) {
		status = http.StatusNotFound
	} else if errors.Is(err, store.ErrAccessDenied) {
		status = http.StatusForbidden
	}
	writeErr(w, status, err.Error())
}

func parseAsOfParam(raw string) int64 {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return 0
	}
	if n, err := strconv.ParseInt(raw, 10, 64); err == nil && n > 0 {
		return n
	}
	if t, err := time.Parse(time.RFC3339, raw); err == nil {
		return t.Unix()
	}
	return 0
}

func (s *Server) handleListMemory(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	mq := store.MemoryQuery{
		Query:          strings.TrimSpace(q.Get("q")),
		ObjType:        strings.TrimSpace(q.Get("obj_type")),
		Status:         strings.TrimSpace(q.Get("status")),
		PathPrefix:     strings.TrimSpace(q.Get("path")),
		AsOfUnix:       parseAsOfParam(q.Get("as_of")),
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
	lag, _ := s.st.ProjectionLag()
	scopes := []string{"project"}
	for _, slot := range agents.Slots() {
		scopes = append(scopes, "repo:"+slot)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"memories":   items,
		"kinds":      []string{"reuse", "ruling", "pitfall", "decision", "gate_log", "diff", "trace"},
		"scopes":     scopes,
		"projection": lag,
		"mode":       agents.MemoryMode(),
	})
}

func (s *Server) handleGetMemory(w http.ResponseWriter, r *http.Request) {
	asOf := parseAsOfParam(r.URL.Query().Get("as_of"))
	ev, err := s.st.GetMemoryAt(r.PathValue("id"), "", true, asOf)
	if err != nil {
		s.memoryErr(w, err)
		return
	}
	grants, _ := s.st.ListGrants(ev.ID)
	writeJSON(w, http.StatusOK, map[string]any{
		"memory": ev,
		"grants": grants,
		"html":   renderMarkdown(ev.Body),
	})
}

func (s *Server) handleCreateMemory(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ObjType    string `json:"obj_type"`
		Kind       string `json:"kind"`
		Scope      string `json:"scope"`
		PathPrefix string `json:"path_prefix"`
		Title      string `json:"title"`
		Summary    string `json:"summary"`
		Body       string `json:"body"`
		Visibility string `json:"visibility"`
		WriteMode  string `json:"write_mode"`
		IssueKey   string `json:"issue_key"`
	}
	if !decode(w, r, &in) {
		return
	}
	ev, err := s.st.RecordMemory(store.MemoryInput{
		ObjType:    in.ObjType,
		Kind:       in.Kind,
		Scope:      in.Scope,
		PathPrefix: in.PathPrefix,
		Title:      in.Title,
		Summary:    in.Summary,
		Body:       in.Body,
		Actor:      agents.Sponsor,
		Visibility: in.Visibility,
		WriteMode:  in.WriteMode,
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

func (s *Server) handleUpdateMemory(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Title      string `json:"title"`
		Summary    string `json:"summary"`
		Body       string `json:"body"`
		Scope      string `json:"scope"`
		Kind       string `json:"kind"`
		PathPrefix string `json:"path_prefix"`
		Visibility string `json:"visibility"`
		Reason     string `json:"reason"`
	}
	if !decode(w, r, &in) {
		return
	}
	ev, err := s.st.UpdateMemory(r.PathValue("id"), store.MemoryInput{
		Kind:       in.Kind,
		Scope:      in.Scope,
		PathPrefix: in.PathPrefix,
		Title:      in.Title,
		Summary:    in.Summary,
		Body:       in.Body,
		Visibility: in.Visibility,
		Actor:      agents.Sponsor,
	}, in.Reason)
	if err != nil {
		s.memoryErr(w, err)
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	grants, _ := s.st.ListGrants(ev.ID)
	writeJSON(w, http.StatusOK, map[string]any{
		"memory": ev,
		"grants": grants,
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
	grants, _ := s.st.ListGrants(ev.ID)
	writeJSON(w, http.StatusOK, map[string]any{
		"memory": ev,
		"grants": grants,
		"html":   renderMarkdown(ev.Body),
	})
}

func (s *Server) handleMemoryPurge(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Reason string `json:"reason"`
	}
	if !decode(w, r, &in) {
		return
	}
	if err := s.st.PurgeMemory(r.PathValue("id"), agents.Sponsor, in.Reason); err != nil {
		s.memoryErr(w, err)
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	writeJSON(w, http.StatusOK, map[string]any{"purged": r.PathValue("id")})
}

func (s *Server) handleMemorySupersede(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Title      string `json:"title"`
		Summary    string `json:"summary"`
		Body       string `json:"body"`
		Scope      string `json:"scope"`
		Kind       string `json:"kind"`
		PathPrefix string `json:"path_prefix"`
		Visibility string `json:"visibility"`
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
		Visibility: in.Visibility,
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

func (s *Server) handleMemoryCompress(w http.ResponseWriter, r *http.Request) {
	var in struct {
		SourceIDs []string `json:"source_ids"`
		Title     string   `json:"title"`
		Summary   string   `json:"summary"`
		Body      string   `json:"body"`
		Reason    string   `json:"reason"`
	}
	if !decode(w, r, &in) {
		return
	}
	ev, err := s.st.CompressMemories(in.SourceIDs, store.MemoryInput{
		Title:   in.Title,
		Summary: in.Summary,
		Body:    in.Body,
		Actor:   agents.Sponsor,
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

func (s *Server) handleMemoryDecay(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Days int `json:"days"`
	}
	_ = decode(w, r, &in)
	archived, err := s.st.DecayMemories(in.Days, agents.Sponsor)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if len(archived) > 0 {
		s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	}
	writeJSON(w, http.StatusOK, map[string]any{"decayed": archived})
}

func (s *Server) handleMemoryStatus(w http.ResponseWriter, _ *http.Request) {
	lag, err := s.st.ProjectionLag()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, lag)
}

func (s *Server) handleMemoryProject(w http.ResponseWriter, _ *http.Request) {
	n, err := s.st.ProjectPending(200)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	lag, _ := s.st.ProjectionLag()
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	writeJSON(w, http.StatusOK, map[string]any{"projected": n, "projection": lag})
}

func (s *Server) handleMemoryRebuild(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Canonical bool `json:"canonical"`
	}
	_ = decode(w, r, &in)
	if in.Canonical {
		replayed, active, err := s.st.RebuildCanonicalFromEvents()
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
		writeJSON(w, http.StatusOK, map[string]any{"replayed_events": replayed, "indexed": active, "canonical": true})
		return
	}
	n, err := s.st.RebuildMemoryIndex()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	writeJSON(w, http.StatusOK, map[string]any{"indexed": n})
}

func (s *Server) handleMemoryGrants(w http.ResponseWriter, r *http.Request) {
	grants, err := s.st.ListGrants(r.PathValue("id"))
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"grants": grants})
}

func (s *Server) handleCreateMemoryGrant(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Grantee    string `json:"grantee"`
		Permission string `json:"permission"`
		Reason     string `json:"reason"`
	}
	if !decode(w, r, &in) {
		return
	}
	g, err := s.st.GrantAccess(store.GrantInput{
		TargetType: "object",
		TargetID:   r.PathValue("id"),
		Grantee:    in.Grantee,
		Permission: in.Permission,
		GrantedBy:  agents.Sponsor,
		Reason:     in.Reason,
	})
	if err != nil {
		s.memoryErr(w, err)
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	writeJSON(w, http.StatusCreated, map[string]any{"grant": g})
}

func (s *Server) handleRevokeMemoryGrant(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Reason string `json:"reason"`
	}
	_ = decode(w, r, &in)
	if err := s.st.RevokeGrant(r.PathValue("grantId"), agents.Sponsor, in.Reason); err != nil {
		s.memoryErr(w, err)
		return
	}
	s.mgr.Notify(agents.Event{Kind: agents.EventMemoryChanged})
	writeJSON(w, http.StatusOK, map[string]any{"revoked": r.PathValue("grantId")})
}
