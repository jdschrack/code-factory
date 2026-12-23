package web

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/design"
)

const maxStudioBody = 2 << 20

func (s *Server) registerStudioRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/studio/docs", s.handleStudioListDocs)
	mux.HandleFunc("POST /api/studio/docs", s.handleStudioCreateDoc)
	mux.HandleFunc("GET /api/studio/docs/{id}", s.handleStudioGetDoc)
	mux.HandleFunc("PUT /api/studio/docs/{id}", s.handleStudioSaveDoc)
	mux.HandleFunc("DELETE /api/studio/docs/{id}", s.handleStudioDeleteDoc)
	mux.HandleFunc("GET /api/studio/docs/{id}/export", s.handleStudioExport)
	mux.HandleFunc("GET /api/studio/docs/{id}/audit", s.handleStudioAudit)
	mux.HandleFunc("POST /api/studio/docs/{id}/comments", s.handleStudioAddComment)
	mux.HandleFunc("POST /api/studio/docs/{id}/comments/{cid}/reply", s.handleStudioReplyComment)
	mux.HandleFunc("POST /api/studio/docs/{id}/comments/{cid}/resolve", s.handleStudioResolveComment)
	mux.HandleFunc("GET /api/studio/tokens", s.handleStudioTokens)
	mux.HandleFunc("GET /api/studio/blocks", s.handleStudioGetBlocks)
	mux.HandleFunc("PUT /api/studio/blocks", s.handleStudioSaveBlocks)
	mux.HandleFunc("GET /api/studio/context", s.handleStudioGetContext)
	mux.HandleFunc("PUT /api/studio/context", s.handleStudioSetContext)
}

func studioActor() string {
	if s := strings.TrimSpace(agents.Sponsor); s != "" {
		return s
	}
	return "human"
}

func (s *Server) notifyDesign() {
	if s.mgr != nil {
		s.mgr.Notify(agents.Event{Kind: agents.EventDesignChanged})
	}
}

func writeDesignErr(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, design.ErrInvalidSlug), errors.Is(err, design.ErrValidation):
		writeErr(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, design.ErrNotFound):
		writeErr(w, http.StatusNotFound, err.Error())
	case errors.Is(err, design.ErrAlreadyExists), errors.Is(err, design.ErrVersionConflict):
		writeErr(w, http.StatusConflict, err.Error())
	default:
		writeErr(w, http.StatusInternalServerError, err.Error())
	}
}

func (s *Server) handleStudioListDocs(w http.ResponseWriter, _ *http.Request) {
	docs, err := s.studio.List()
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"documents": docs})
}

func (s *Server) handleStudioCreateDoc(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ID      string `json:"id"`
		Name    string `json:"name"`
		Starter bool   `json:"starter"`
	}
	if !decode(w, r, &in) {
		return
	}
	doc, err := s.studio.Create(in.ID, in.Name, in.Starter, studioActor())
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	s.notifyDesign()
	writeJSON(w, http.StatusCreated, map[string]any{"document": doc})
}

func (s *Server) handleStudioGetDoc(w http.ResponseWriter, r *http.Request) {
	doc, err := s.studio.Get(r.PathValue("id"))
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"document": doc})
}

func (s *Server) handleStudioSaveDoc(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Document        design.Document `json:"document"`
		ExpectedVersion int             `json:"expected_version"`
	}
	if !decode(w, r, &in) {
		return
	}
	in.Document.ID = r.PathValue("id")
	saved, err := s.studio.Save(&in.Document, in.ExpectedVersion, studioActor())
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	s.notifyDesign()
	writeJSON(w, http.StatusOK, map[string]any{"document": saved})
}

func (s *Server) handleStudioDeleteDoc(w http.ResponseWriter, r *http.Request) {
	if err := s.studio.Delete(r.PathValue("id")); err != nil {
		writeDesignErr(w, err)
		return
	}
	s.notifyDesign()
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleStudioExport(w http.ResponseWriter, r *http.Request) {
	doc, err := s.studio.Get(r.PathValue("id"))
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	res, err := design.ExportCode(doc, r.URL.Query().Get("target"))
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleStudioAudit(w http.ResponseWriter, r *http.Request) {
	doc, err := s.studio.Get(r.PathValue("id"))
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, design.Audit(doc, r.URL.Query().Get("frame")))
}

func (s *Server) handleStudioAddComment(w http.ResponseWriter, r *http.Request) {
	var in struct {
		PageID    string  `json:"page_id"`
		FrameID   string  `json:"frame_id"`
		NodeID    string  `json:"node_id"`
		X         float64 `json:"x"`
		Y         float64 `json:"y"`
		Body      string  `json:"body"`
		ChannelID int64   `json:"channel_id"`
	}
	if !decode(w, r, &in) {
		return
	}
	body := strings.TrimSpace(in.Body)
	if body == "" {
		writeErr(w, http.StatusBadRequest, "comment body must not be empty")
		return
	}

	actor := studioActor()
	var created design.Comment
	var woken []agents.AgentID
	docID := r.PathValue("id")
	doc, err := s.studio.Mutate(docID, actor, func(d *design.Document) error {
		pageID := in.PageID
		if pageID == "" && len(d.Pages) > 0 {
			pageID = d.Pages[0].ID
		}
		created = design.Comment{
			ID:        design.NewID("pin"),
			PageID:    pageID,
			FrameID:   in.FrameID,
			NodeID:    in.NodeID,
			X:         in.X,
			Y:         in.Y,
			Author:    actor,
			Body:      body,
			CreatedAt: time.Now().UTC().Format(time.RFC3339),
			ChannelID: in.ChannelID,
		}
		d.Comments = append(d.Comments, created)
		return nil
	})
	if err != nil {
		writeDesignErr(w, err)
		return
	}

	// Optionally mirror the pin into a chat channel so mentioning @agent wakes them with exact canvas coordinates.
	if in.ChannelID > 0 && s.mgr != nil {
		ref := fmt.Sprintf("[Design pin %s · doc `%s`", created.ID, docID)
		if created.FrameID != "" {
			ref += fmt.Sprintf(" · frame `%s`", created.FrameID)
		}
		if created.NodeID != "" {
			ref += fmt.Sprintf(" · node `%s`", created.NodeID)
		}
		ref += "]\n" + body
		if msg, wlist, err := s.mgr.EnqueueHumanMessage(in.ChannelID, ref); err == nil {
			woken = wlist
			_, _ = s.studio.Mutate(docID, actor, func(d *design.Document) error {
				for i := range d.Comments {
					if d.Comments[i].ID == created.ID {
						d.Comments[i].MessageID = msg.ID
						created.MessageID = msg.ID
						break
					}
				}
				return nil
			})
		}
	}

	s.notifyDesign()
	writeJSON(w, http.StatusCreated, map[string]any{"comment": created, "document": doc, "woken": woken})
}

func (s *Server) handleStudioReplyComment(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Body string `json:"body"`
	}
	if !decode(w, r, &in) {
		return
	}
	body := strings.TrimSpace(in.Body)
	if body == "" {
		writeErr(w, http.StatusBadRequest, "reply body must not be empty")
		return
	}
	actor := studioActor()
	cid := r.PathValue("cid")
	doc, err := s.studio.Mutate(r.PathValue("id"), actor, func(d *design.Document) error {
		for i := range d.Comments {
			if d.Comments[i].ID == cid {
				d.Comments[i].Replies = append(d.Comments[i].Replies, design.CommentReply{
					ID:        design.NewID("rep"),
					Author:    actor,
					Body:      body,
					CreatedAt: time.Now().UTC().Format(time.RFC3339),
				})
				return nil
			}
		}
		return design.ErrNotFound
	})
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	s.notifyDesign()
	writeJSON(w, http.StatusOK, map[string]any{"document": doc})
}

func (s *Server) handleStudioResolveComment(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Resolved bool `json:"resolved"`
	}
	if !decode(w, r, &in) {
		return
	}
	cid := r.PathValue("cid")
	doc, err := s.studio.Mutate(r.PathValue("id"), studioActor(), func(d *design.Document) error {
		for i := range d.Comments {
			if d.Comments[i].ID == cid {
				d.Comments[i].Resolved = in.Resolved
				return nil
			}
		}
		return design.ErrNotFound
	})
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	s.notifyDesign()
	writeJSON(w, http.StatusOK, map[string]any{"document": doc})
}

func (s *Server) handleStudioTokens(w http.ResponseWriter, _ *http.Request) {
	tokens, err := s.studio.LoadTokens()
	if err != nil {
		writeJSON(w, http.StatusOK, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, tokens)
}

func (s *Server) handleStudioGetBlocks(w http.ResponseWriter, _ *http.Request) {
	lib, err := s.studio.GetBlocks()
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, lib)
}

func (s *Server) handleStudioSaveBlocks(w http.ResponseWriter, r *http.Request) {
	var lib design.BlockLibrary
	if !decode(w, r, &lib) {
		return
	}
	saved, err := s.studio.SaveBlocks(&lib, studioActor())
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	s.notifyDesign()
	writeJSON(w, http.StatusOK, saved)
}

func (s *Server) handleStudioGetContext(w http.ResponseWriter, _ *http.Request) {
	ctx, err := s.studio.ReadContext()
	if err != nil {
		writeDesignErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, ctx)
}

func (s *Server) handleStudioSetContext(w http.ResponseWriter, r *http.Request) {
	var ctx design.StudioContext
	if !decode(w, r, &ctx) {
		return
	}
	if err := s.studio.WriteContext(ctx); err != nil {
		writeDesignErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}
