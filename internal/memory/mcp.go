package memory

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

const (
	mcpProtocolVersion = "2024-11-05"
	mcpServerName      = "factory-memory"
	mcpServerVersion   = "1.1.0"
)

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type mcpTool struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	InputSchema map[string]any `json:"inputSchema"`
}

// ServeMCP runs a newline-delimited JSON-RPC 2.0 MCP server over r/w backed by st.
func ServeMCP(ctx context.Context, st *store.Store, r io.Reader, w io.Writer) error {
	sc := bufio.NewScanner(r)
	sc.Buffer(make([]byte, 64<<10), 4<<20)
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)

	for sc.Scan() {
		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
		}
		line := strings.TrimSpace(sc.Text())
		if line == "" {
			continue
		}
		var req rpcRequest
		if err := json.Unmarshal([]byte(line), &req); err != nil {
			_ = enc.Encode(rpcResponse{
				JSONRPC: "2.0",
				Error:   &rpcError{Code: -32700, Message: "parse error: " + err.Error()},
			})
			continue
		}
		if len(req.ID) == 0 || string(req.ID) == "null" {
			continue
		}
		resp := handleMCPRequest(st, req)
		if err := enc.Encode(resp); err != nil {
			return err
		}
	}
	return sc.Err()
}

func handleMCPRequest(st *store.Store, req rpcRequest) rpcResponse {
	ok := func(res any) rpcResponse { return rpcResponse{JSONRPC: "2.0", ID: req.ID, Result: res} }
	fail := func(code int, msg string) rpcResponse {
		return rpcResponse{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: code, Message: msg}}
	}

	switch req.Method {
	case "initialize":
		return ok(map[string]any{
			"protocolVersion": mcpProtocolVersion,
			"capabilities":    map[string]any{"tools": map[string]any{}},
			"serverInfo":      map[string]any{"name": mcpServerName, "version": mcpServerVersion},
		})
	case "ping":
		return ok(map[string]any{})
	case "tools/list":
		if agents.MemoryMode() == agents.ModeOff {
			return ok(map[string]any{"tools": []mcpTool{}})
		}
		return ok(map[string]any{"tools": mcpTools()})
	case "tools/call":
		var call struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &call); err != nil {
			return fail(-32602, "invalid tools/call params: "+err.Error())
		}
		var out any
		var err error
		if agents.MemoryMode() == agents.ModeOff {
			err = errors.New("memory is disabled in this run")
		} else {
			out, err = dispatchMCPTool(st, call.Name, call.Arguments)
		}
		if err != nil {
			return ok(map[string]any{
				"isError": true,
				"content": []map[string]string{{"type": "text", "text": err.Error()}},
			})
		}
		return ok(map[string]any{
			"content": []map[string]string{{"type": "text", "text": render(call.Name, out)}},
		})
	default:
		return fail(-32601, "method not found: "+req.Method)
	}
}

// ToolSchemas is the tools/list payload, for the context audit.
func ToolSchemas() []byte {
	raw, _ := json.Marshal(mcpTools())
	return raw
}

// render turns a tool result into text. Lean mode returns manifest lines; only memory_show hydrates.
func render(tool string, out any) string {
	if agents.MemoryMode() == agents.ModeLean && tool != "memory_show" {
		switch v := out.(type) {
		case []store.MemoryEvidence:
			return store.Manifest(v)
		case store.MemoryEvidence:
			return store.Manifest([]store.MemoryEvidence{v})
		}
	}
	if s, ok := out.(string); ok {
		return s
	}
	raw, _ := json.MarshalIndent(out, "", "  ")
	return string(raw)
}

// mcpActor is the agent named by FACTORY_AGENT, held to its rights, or else the sponsor.
func mcpActor(action, scope, createdBy string) (string, error) {
	env := strings.TrimSpace(os.Getenv("FACTORY_AGENT"))
	if env == "" {
		return agents.Sponsor, nil
	}
	id, ok := agents.ParseAgentID(env)
	if !ok {
		return "", fmt.Errorf("unknown FACTORY_AGENT %q", env)
	}
	meta := agents.Registry[id]
	if !meta.AllowsMemory(action, scope, createdBy) {
		return "", fmt.Errorf("%s may not run memory %s (scope=%q)", id, action, scope)
	}
	return meta.Display, nil
}

func mcpReadActor() string {
	if env := strings.TrimSpace(os.Getenv("FACTORY_AGENT")); env != "" {
		if id, ok := agents.ParseAgentID(env); ok {
			return agents.Registry[id].Display
		}
		return env
	}
	return ""
}

func parseAsOfMCP(raw string) (int64, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return 0, nil
	}
	if n, err := strconv.ParseInt(raw, 10, 64); err == nil && n > 0 {
		return n, nil
	}
	if t, err := time.Parse(time.RFC3339, raw); err == nil {
		return t.Unix(), nil
	}
	return 0, fmt.Errorf("invalid as_of %q: use RFC3339 or unix seconds", raw)
}

func dispatchMCPTool(st *store.Store, name string, raw json.RawMessage) (any, error) {
	if len(raw) == 0 {
		raw = []byte("{}")
	}
	resolveChannelID := func(chName, branch, issueKey string) int64 {
		if chName == "" {
			chName = os.Getenv("FACTORY_CHANNEL")
		}
		if chName != "" {
			if ch, err := st.GetChannel(chName); err == nil {
				return ch.ID
			}
		}
		if branch != "" {
			if id, ok, err := st.ChannelIDByBranch(branch); err == nil && ok {
				return id
			}
		}
		if issueKey != "" {
			if id, ok, err := st.ChannelIDByIssue(issueKey); err == nil && ok {
				return id
			}
		}
		return 0
	}
	runID, _ := strconv.ParseInt(os.Getenv("FACTORY_RUN_ID"), 10, 64)

	switch name {
	case "memory_query":
		var in struct {
			Query          string `json:"query"`
			Scope          string `json:"scope"`
			Kind           string `json:"kind"`
			ObjType        string `json:"obj_type"`
			PathPrefix     string `json:"path_prefix"`
			AsOf           string `json:"as_of"`
			IncludeHistory bool   `json:"include_history"`
			Limit          int    `json:"limit"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		asOf, err := parseAsOfMCP(in.AsOf)
		if err != nil {
			return nil, err
		}
		q := store.MemoryQuery{
			Query:          in.Query,
			ObjType:        in.ObjType,
			PathPrefix:     in.PathPrefix,
			Actor:          mcpReadActor(),
			AsOfUnix:       asOf,
			IncludeHistory: in.IncludeHistory,
			Limit:          in.Limit,
		}
		if in.Scope != "" {
			sc, err := store.ValidateMemoryScope(in.Scope)
			if err != nil {
				return nil, err
			}
			q.Scopes = []string{sc}
		}
		if in.Kind != "" {
			q.Kinds = []string{in.Kind}
		}
		return st.QueryMemories(q)

	case "memory_show":
		var in struct {
			ID             string `json:"id"`
			AsOf           string `json:"as_of"`
			IncludeHistory bool   `json:"include_history"`
			Lines          string `json:"lines"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		if strings.TrimSpace(in.ID) == "" {
			return nil, errors.New("id is required")
		}
		asOf, err := parseAsOfMCP(in.AsOf)
		if err != nil {
			return nil, err
		}
		ev, err := st.GetMemoryAt(in.ID, mcpReadActor(), in.IncludeHistory, asOf)
		if err != nil || in.Lines == "" {
			if ev.Kind == "gate_log" && agents.MemoryMode() == agents.ModeLean {
				ev.Body = store.GateLogTail(ev.Body)
			}
			return ev, err
		}
		return store.SliceLines(ev.Body, in.Lines)

	case "memory_record":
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
			Channel    string `json:"channel"`
			MessageID  int64  `json:"message_id"`
			IssueKey   string `json:"issue_key"`
			CommitSHA  string `json:"commit_sha"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		sc, err := store.ValidateMemoryScope(in.Scope)
		if err != nil {
			return nil, err
		}
		who, err := mcpActor("record", sc, "")
		if err != nil {
			return nil, err
		}
		return st.RecordMemory(store.MemoryInput{
			ObjType:    in.ObjType,
			Kind:       in.Kind,
			Scope:      sc,
			PathPrefix: in.PathPrefix,
			Title:      in.Title,
			Summary:    in.Summary,
			Body:       in.Body,
			Actor:      who,
			Visibility: in.Visibility,
			WriteMode:  in.WriteMode,
			ChannelID:  resolveChannelID(in.Channel, "", in.IssueKey),
			MessageID:  in.MessageID,
			RunID:      runID,
			IssueKey:   in.IssueKey,
			CommitSHA:  in.CommitSHA,
		})

	case "memory_update":
		var in struct {
			ID         string `json:"id"`
			Title      string `json:"title"`
			Summary    string `json:"summary"`
			Body       string `json:"body"`
			Scope      string `json:"scope"`
			Kind       string `json:"kind"`
			PathPrefix string `json:"path_prefix"`
			Visibility string `json:"visibility"`
			WriteMode  string `json:"write_mode"`
			Reason     string `json:"reason"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		old, err := st.GetMemory(in.ID, false)
		if err != nil {
			return nil, err
		}
		who, err := mcpActor("supersede", old.Scope, old.CreatedBy)
		if err != nil {
			return nil, err
		}
		return st.UpdateMemory(old.ID, store.MemoryInput{
			Kind:       in.Kind,
			Scope:      in.Scope,
			PathPrefix: in.PathPrefix,
			Title:      in.Title,
			Summary:    in.Summary,
			Body:       in.Body,
			Visibility: in.Visibility,
			WriteMode:  in.WriteMode,
			Actor:      who,
			RunID:      runID,
		}, in.Reason)

	case "memory_supersede":
		var in struct {
			ID         string `json:"id"`
			Title      string `json:"title"`
			Summary    string `json:"summary"`
			Body       string `json:"body"`
			Scope      string `json:"scope"`
			Kind       string `json:"kind"`
			PathPrefix string `json:"path_prefix"`
			Visibility string `json:"visibility"`
			WriteMode  string `json:"write_mode"`
			Reason     string `json:"reason"`
			Channel    string `json:"channel"`
			IssueKey   string `json:"issue_key"`
			CommitSHA  string `json:"commit_sha"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		old, err := st.GetMemory(in.ID, false)
		if err != nil {
			return nil, err
		}
		sc := old.Scope
		if in.Scope != "" {
			if sc, err = store.ValidateMemoryScope(in.Scope); err != nil {
				return nil, err
			}
		}
		who, err := mcpActor("supersede", sc, old.CreatedBy)
		if err != nil {
			return nil, err
		}
		return st.SupersedeMemory(old.ID, store.MemoryInput{
			Kind:       in.Kind,
			Scope:      sc,
			PathPrefix: in.PathPrefix,
			Title:      in.Title,
			Summary:    in.Summary,
			Body:       in.Body,
			Visibility: in.Visibility,
			WriteMode:  in.WriteMode,
			Actor:      who,
			ChannelID:  resolveChannelID(in.Channel, "", in.IssueKey),
			RunID:      runID,
			IssueKey:   in.IssueKey,
			CommitSHA:  in.CommitSHA,
		}, in.Reason)

	case "memory_compress":
		var in struct {
			SourceIDs []string `json:"source_ids"`
			Title     string   `json:"title"`
			Summary   string   `json:"summary"`
			Body      string   `json:"body"`
			Reason    string   `json:"reason"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		who, err := mcpActor("supersede", "", "")
		if err != nil {
			return nil, err
		}
		return st.CompressMemories(in.SourceIDs, store.MemoryInput{
			Title:   in.Title,
			Summary: in.Summary,
			Body:    in.Body,
			Actor:   who,
			RunID:   runID,
		}, in.Reason)

	case "memory_decay":
		var in struct {
			Days int `json:"days"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		who, err := mcpActor("archive", "", "")
		if err != nil {
			return nil, err
		}
		archived, err := st.DecayMemories(in.Days, who)
		if err != nil {
			return nil, err
		}
		return map[string]any{"decayed": archived}, nil

	case "memory_lifecycle":
		var in struct {
			ID     string `json:"id"`
			Action string `json:"action"`
			Reason string `json:"reason"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		cur, err := st.GetMemory(in.ID, false)
		if err != nil {
			return nil, err
		}
		who, err := mcpActor(strings.ToLower(strings.TrimSpace(in.Action)), cur.Scope, cur.CreatedBy)
		if err != nil {
			return nil, err
		}
		return st.SetMemoryLifecycle(cur.ID, in.Action, who, in.Reason)

	case "memory_share":
		var in struct {
			TargetID   string `json:"target_id"`
			TargetType string `json:"target_type"`
			Grantee    string `json:"grantee"`
			Permission string `json:"permission"`
			Reason     string `json:"reason"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		targetType := in.TargetType
		if targetType == "" {
			if in.TargetID == "project" || strings.Contains(in.TargetID, ":") {
				targetType = "scope"
			} else {
				targetType = "object"
			}
		}
		createdBy := ""
		if targetType == "object" {
			if cur, err := st.GetMemory(in.TargetID, false); err == nil {
				createdBy = cur.Owner
			}
		}
		who, err := mcpActor("supersede", in.TargetID, createdBy)
		if err != nil {
			return nil, err
		}
		return st.GrantAccess(store.GrantInput{
			TargetType: targetType,
			TargetID:   in.TargetID,
			Grantee:    in.Grantee,
			Permission: in.Permission,
			GrantedBy:  who,
			Reason:     in.Reason,
		})

	case "memory_revoke":
		var in struct {
			GrantID string `json:"grant_id"`
			Reason  string `json:"reason"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		who, err := mcpActor("supersede", "", "")
		if err != nil {
			return nil, err
		}
		if err := st.RevokeGrant(in.GrantID, who, in.Reason); err != nil {
			return nil, err
		}
		return map[string]any{"revoked": in.GrantID}, nil

	case "memory_status":
		return st.ProjectionLag()

	case "memory_state":
		var in struct {
			Channel         string `json:"channel"`
			Branch          string `json:"branch"`
			IssueKey        string `json:"issue_key"`
			Stage           string `json:"stage"`
			Goal            string `json:"goal"`
			AddFinding      string `json:"add_finding"`
			ClearFindings   bool   `json:"clear_findings"`
			AddDecision     string `json:"add_decision"`
			LastGateSummary string `json:"last_gate_summary"`
		}
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, err
		}
		chID := resolveChannelID(in.Channel, in.Branch, in.IssueKey)
		if chID == 0 {
			if ch, err := st.GetChannel("general"); err == nil {
				chID = ch.ID
			}
		}
		if chID == 0 {
			return nil, errors.New("specify channel, branch, or issue_key")
		}
		mutating := in.Stage != "" || in.Goal != "" || in.AddFinding != "" || in.ClearFindings || in.AddDecision != "" || in.LastGateSummary != ""
		if !mutating {
			ws, ok, err := st.GetWorkState(chID)
			if err != nil {
				return nil, err
			}
			if !ok {
				return map[string]any{"found": false}, nil
			}
			return ws, nil
		}
		who, err := mcpActor("state", "", "")
		if err != nil {
			return nil, err
		}
		cur, _, err := st.GetWorkState(chID)
		if err != nil {
			return nil, err
		}
		patch := store.WorkState{
			ChannelID:       chID,
			IssueKey:        in.IssueKey,
			Branch:          in.Branch,
			Stage:           in.Stage,
			Goal:            in.Goal,
			LastGateSummary: in.LastGateSummary,
		}
		if in.ClearFindings {
			patch.OpenFindings = []string{}
		} else if in.AddFinding != "" {
			patch.OpenFindings = append(append([]string{}, cur.OpenFindings...), in.AddFinding)
		}
		if in.AddDecision != "" {
			patch.DecisionsMade = append(append([]string{}, cur.DecisionsMade...), in.AddDecision)
		}
		return st.UpsertWorkState(patch, who, "state_update", 0, runID)

	default:
		return nil, fmt.Errorf("unknown tool %q", name)
	}
}

func mcpTools() []mcpTool {
	obj := func(props map[string]any, required ...string) map[string]any {
		m := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			m["required"] = required
		}
		return m
	}
	str := func(desc string) map[string]any { return map[string]any{"type": "string", "description": desc} }
	boolT := func(desc string) map[string]any { return map[string]any{"type": "boolean", "description": desc} }
	intT := func(desc string) map[string]any { return map[string]any{"type": "integer", "description": desc} }
	strArr := func(desc string) map[string]any {
		return map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "description": desc}
	}

	return []mcpTool{
		{
			Name:        "memory_query",
			Description: "Hybrid FTS5 + local semantic vector search over canonical factory memories/artifacts with provenance, policy decision, retrieval trace, and optional temporal as_of hydration.",
			InputSchema: obj(map[string]any{
				"query":           str("Full-text / semantic search terms (optional)."),
				"scope":           str("Filter scope: project, repo:<slot>, issue:<key>, channel:<name>."),
				"kind":            str("Filter kind: reuse, ruling, pitfall, decision, gate_log, diff, trace."),
				"obj_type":        str("Filter obj_type: memory or artifact."),
				"path_prefix":     str("Optional path prefix inside a repository."),
				"as_of":           str("Optional temporal point-in-time timestamp (RFC3339 or unix seconds)."),
				"include_history": boolT("Include superseded/archived/quarantined entries."),
				"limit":           intT("Max results (default 20)."),
			}),
		},
		{
			Name:        "memory_show",
			Description: "Show one canonical memory or artifact with full body, provenance, policy decision, retrieval trace, relations, and optional version history.",
			InputSchema: obj(map[string]any{
				"id":              str("Memory ID, e.g. MEM-1."),
				"as_of":           str("Optional temporal point-in-time timestamp (RFC3339 or unix seconds)."),
				"include_history": boolT("Include immutable version snapshots."),
				"lines":           str("Return only body lines from:to, e.g. 40:80."),
			}, "id"),
		},
		{
			Name:        "memory_record",
			Description: "Record a canonical memory or artifact. Supports visibility (shared/restricted/private) and write_mode (strict/bounded/eventual). Secrets and personal identifiers are rejected.",
			InputSchema: obj(map[string]any{
				"kind":        str("reuse, ruling, pitfall, decision, gate_log, diff, or trace."),
				"scope":       str("project, repo:<slot>, issue:<key>, or channel:<name>."),
				"title":       str("Short descriptive title."),
				"body":        str("Concrete detail (file paths, helper names, invariant, or ruling)."),
				"obj_type":    str("memory (default) or artifact."),
				"summary":     str("Optional one-line pointer summary for briefs (<=160 chars)."),
				"path_prefix": str("Optional repo path prefix, e.g. src/auth/."),
				"visibility":  str("shared (default), restricted, or private."),
				"write_mode":  str("strict (default), bounded, or eventual."),
				"channel":     str("Optional source channel name."),
				"issue_key":   str("Optional related issue key."),
				"commit_sha":  str("Optional related git commit SHA."),
			}, "kind", "scope", "title", "body"),
		},
		{
			Name:        "memory_update",
			Description: "Create an in-place version increment (v2, v3, ...) on an active canonical memory while preserving prior temporal snapshots.",
			InputSchema: obj(map[string]any{
				"id":         str("Existing memory ID."),
				"body":       str("Updated body."),
				"reason":     str("Why the version is being updated."),
				"title":      str("Optional updated title."),
				"summary":    str("Optional updated summary."),
				"visibility": str("Optional updated visibility."),
				"write_mode": str("strict (default), bounded, or eventual."),
			}, "id", "body"),
		},
		{
			Name:        "memory_supersede",
			Description: "Replace an outdated memory with a new canonical ID and record a supersedes edge.",
			InputSchema: obj(map[string]any{
				"id":          str("Existing memory ID to supersede."),
				"body":        str("Replacement body."),
				"reason":      str("Why the previous memory is being replaced."),
				"title":       str("Optional new title."),
				"summary":     str("Optional new one-line summary."),
				"scope":       str("Optional new scope."),
				"kind":        str("Optional new kind."),
				"path_prefix": str("Optional new path prefix."),
				"visibility":  str("Optional visibility."),
			}, "id", "body"),
		},
		{
			Name:        "memory_compress",
			Description: "Consolidate 2+ overlapping active memories into one canonical memory linked via derived_from edges and archive the sources.",
			InputSchema: obj(map[string]any{
				"source_ids": strArr("Array of 2+ active memory IDs to compress."),
				"title":      str("Title for the consolidated memory."),
				"body":       str("Consolidated body text."),
				"reason":     str("Why these entries are being consolidated."),
			}, "source_ids"),
		},
		{
			Name:        "memory_decay",
			Description: "Archive stale unreinforced non-ruling memories older than days (default 30).",
			InputSchema: obj(map[string]any{
				"days": intT("Stale age threshold in days (default 30)."),
			}),
		},
		{
			Name:        "memory_lifecycle",
			Description: "Apply reinforce, archive, quarantine, or activate to a memory object.",
			InputSchema: obj(map[string]any{
				"id":     str("Memory ID."),
				"action": str("reinforce, archive, quarantine, or activate."),
				"reason": str("Optional reason."),
			}, "id", "action"),
		},
		{
			Name:        "memory_share",
			Description: "Create a collaboration sharing grant allowing a grantee (e.g. agent:builder or *) access to a restricted/private memory or scope.",
			InputSchema: obj(map[string]any{
				"target_id":   str("Memory ID (e.g. MEM-4) or scope (e.g. repo:api)."),
				"target_type": str("object or scope (inferred automatically if omitted)."),
				"grantee":     str("Recipient, e.g. agent:builder or *."),
				"permission":  str("read (default), write, or supersede."),
				"reason":      str("Why access is granted."),
			}, "target_id", "grantee"),
		},
		{
			Name:        "memory_revoke",
			Description: "Revoke a collaboration sharing grant by grant_id (e.g. GR-1).",
			InputSchema: obj(map[string]any{
				"grant_id": str("Grant ID to revoke."),
				"reason":   str("Optional reason."),
			}, "grant_id"),
		},
		{
			Name:        "memory_status",
			Description: "Return observable consistency watermarks and lag for both derived search planes (FTS5 and local semantic vector).",
			InputSchema: obj(map[string]any{}),
		},
		{
			Name:        "memory_state",
			Description: "Read or update canonical live WorkState for a story channel.",
			InputSchema: obj(map[string]any{
				"channel":           str("Channel name."),
				"branch":            str("Bound git branch."),
				"issue_key":         str("issue key."),
				"stage":             str("Current workflow stage."),
				"goal":              str("Concise current objective."),
				"add_finding":       str("Append an unresolved review finding."),
				"clear_findings":    boolT("Clear open findings once resolved."),
				"add_decision":      str("Append a story decision."),
				"last_gate_summary": str("Latest gate pass/fail summary."),
			}),
		},
	}
}
