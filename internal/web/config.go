package web

import (
	"context"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
)

func (s *Server) registerConfigRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/config", s.handleGetConfig)
	mux.HandleFunc("PUT /api/config", s.handleSaveConfig)
	mux.HandleFunc("GET /api/config/binaries", s.handleDetectBinaries)
	mux.HandleFunc("POST /api/config/probe-binary", s.handleProbeBinary)
	mux.HandleFunc("POST /api/config/check-repo", s.handleCheckRepo)
}

func (s *Server) configPayload(ctx context.Context) map[string]any {
	cfg := agents.CurrentConfig()
	shared, _ := agents.ReadInstructionFile(s.root, "AGENTS.md")
	agentInst := make(map[string]string, len(cfg.Agents))
	for _, a := range cfg.Agents {
		path := a.Guide
		if path == "" {
			path = "agents/" + a.ID + ".md"
		}
		if text, err := agents.ReadInstructionFile(s.root, path); err == nil {
			agentInst[a.ID] = text
		}
	}
	_, statErr := os.Stat(filepath.Join(s.root, agents.ConfigFile))
	return map[string]any{
		"config":              cfg,
		"shared_instructions": shared,
		"agent_instructions":  agentInst,
		"binaries":            agents.DetectBinariesInRoot(ctx, s.root, cfg.CLIs),
		"repo_status":         agents.CheckRepos(s.root, cfg.Repos),
		"factory_root":        s.root,
		"config_exists":       statErr == nil,
	}
}

func (s *Server) handleGetConfig(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
	defer cancel()
	writeJSON(w, http.StatusOK, s.configPayload(ctx))
}

func (s *Server) handleDetectBinaries(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
	defer cancel()
	cfg := agents.CurrentConfig()
	writeJSON(w, http.StatusOK, map[string]any{
		"binaries": agents.DetectBinariesInRoot(ctx, s.root, cfg.CLIs),
	})
}

func (s *Server) handleProbeBinary(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Binary   string `json:"binary"`
		ID       string `json:"id"`
		Protocol string `json:"protocol"`
	}
	if !decode(w, r, &in) {
		return
	}
	if strings.TrimSpace(in.Binary) == "" {
		writeErr(w, http.StatusBadRequest, "binary path or command name is required")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	writeJSON(w, http.StatusOK, agents.ProbeBinaryWithOptions(ctx, in.Binary, in.ID, in.Protocol, s.root))
}

func (s *Server) handleCheckRepo(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Slot string `json:"slot"`
		Path string `json:"path"`
	}
	if !decode(w, r, &in) {
		return
	}
	in.Path = strings.TrimSpace(in.Path)
	if in.Path == "" {
		writeErr(w, http.StatusBadRequest, "repository path is required")
		return
	}
	statuses := agents.CheckRepos(s.root, []agents.Repo{{
		Slot: strings.TrimSpace(in.Slot),
		Path: in.Path,
	}})
	writeJSON(w, http.StatusOK, statuses[0])
}

func (s *Server) handleSaveConfig(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Config             agents.Config     `json:"config"`
		SharedInstructions *string           `json:"shared_instructions"`
		AgentInstructions  map[string]string `json:"agent_instructions"`
	}
	if !decode(w, r, &in) {
		return
	}

	cfg := in.Config
	// Auto-assign agents/<id>.md when instructions are written for an agent without a guide path.
	for i := range cfg.Agents {
		a := &cfg.Agents[i]
		a.ID = strings.ToLower(strings.TrimSpace(a.ID))
		a.CLI = strings.ToLower(strings.TrimSpace(a.CLI))
		a.Guide = strings.TrimSpace(a.Guide)
		if text, ok := in.AgentInstructions[a.ID]; ok && strings.TrimSpace(text) != "" && a.Guide == "" {
			a.Guide = "agents/" + a.ID + ".md"
		}
	}

	if err := agents.ValidateConfig(cfg); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}

	// Validate every instruction file path before writing anything to disk.
	for _, a := range cfg.Agents {
		if a.Guide != "" {
			if _, err := agents.ValidateLocalPath(a.Guide); err != nil {
				writeErr(w, http.StatusBadRequest, err.Error())
				return
			}
		}
	}

	// Reload first (checks running agents) before writing disk state, then persist atomically.
	if s.mgr != nil {
		if err := s.mgr.ReloadConfig(cfg); err != nil {
			if errors.Is(err, agents.ErrAgentBusy) {
				writeErr(w, http.StatusConflict, err.Error())
				return
			}
			writeErr(w, http.StatusBadRequest, err.Error())
			return
		}
	} else if err := agents.Use(cfg); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := agents.SaveConfig(s.root, cfg); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	if in.SharedInstructions != nil {
		existing, _ := agents.ReadInstructionFile(s.root, "AGENTS.md")
		if *in.SharedInstructions != existing && (strings.TrimSpace(*in.SharedInstructions) != "" || existing != "") {
			if err := agents.WriteInstructionFile(s.root, "AGENTS.md", *in.SharedInstructions); err != nil {
				writeErr(w, http.StatusInternalServerError, err.Error())
				return
			}
		}
	}

	for _, a := range cfg.Agents {
		text, ok := in.AgentInstructions[a.ID]
		if !ok || a.Guide == "" {
			continue
		}
		existing, _ := agents.ReadInstructionFile(s.root, a.Guide)
		if text != existing && (strings.TrimSpace(text) != "" || existing != "") {
			if err := agents.WriteInstructionFile(s.root, a.Guide, text); err != nil {
				writeErr(w, http.StatusInternalServerError, err.Error())
				return
			}
		}
	}

	ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
	defer cancel()
	writeJSON(w, http.StatusOK, s.configPayload(ctx))
}
