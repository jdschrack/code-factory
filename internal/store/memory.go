package store

import (
	"bufio"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"regexp"
	"slices"
	"sort"
	"strings"
	"time"
	"unicode"
)

var (
	ErrSensitiveData   = errors.New("memory rejected: contains sensitive credential or personal identifier pattern")
	ErrNoMemory        = errors.New("no memory with that ID")
	ErrAccessDenied    = errors.New("access denied by memory policy")
	MemoryObjectTypes  = []string{"memory", "artifact"}
	MemoryKinds        = []string{"reuse", "ruling", "pitfall", "decision", "gate_log", "diff", "trace"}
	MemoryStatuses     = []string{"active", "superseded", "archived", "quarantined"}
	MemoryActions      = []string{"reinforce", "archive", "quarantine", "activate"}
	MemoryRelTypes     = []string{"supersedes", "derived_from", "applies_to", "contradicts"}
	MemoryVisibilities = []string{"shared", "restricted", "private"}
	MemoryWriteModes   = []string{"strict", "bounded", "eventual"}
	GrantPermissions   = []string{"read", "write", "supersede"}
	GrantTargetTypes   = []string{"object", "scope"}
)

const (
	defaultBriefMaxItems = 8
	defaultBriefMaxChars = 4800
	maxSummaryChars      = 160
)

// MemoryEvent is an immutable row in the append-only causal event log.
type MemoryEvent struct {
	ID              int64  `json:"id"`
	EventType       string `json:"event_type"`
	Actor           string `json:"actor"`
	ObjectID        string `json:"object_id,omitempty"`
	ChannelID       int64  `json:"channel_id,omitempty"`
	MessageID       int64  `json:"message_id,omitempty"`
	RunID           int64  `json:"run_id,omitempty"`
	IssueKey        string `json:"issue_key,omitempty"`
	CommitSHA       string `json:"commit_sha,omitempty"`
	CausedByEventID int64  `json:"caused_by_event_id,omitempty"`
	PayloadJSON     string `json:"payload_json"`
	CreatedAt       string `json:"created_at"`
	CreatedUnix     int64  `json:"created_unix"`
}

// MemoryObject is a canonical, versioned, scoped memory or artifact record.
type MemoryObject struct {
	ID             string `json:"id"`
	ObjType        string `json:"obj_type"`
	Kind           string `json:"kind"`
	Scope          string `json:"scope"`
	PathPrefix     string `json:"path_prefix,omitempty"`
	Title          string `json:"title"`
	Summary        string `json:"summary"`
	Body           string `json:"body"`
	Status         string `json:"status"`
	Version        int    `json:"version"`
	ReinforceCount int    `json:"reinforce_count"`
	CreatedBy      string `json:"created_by"`
	Owner          string `json:"owner"`
	Visibility     string `json:"visibility"`
	SourceEventID  int64  `json:"source_event_id"`
	CreatedAt      string `json:"created_at"`
	UpdatedAt      string `json:"updated_at"`
	LastUsedAt     string `json:"last_used_at"`
	UpdatedUnix    int64  `json:"-"`
	ValidFromUnix  int64  `json:"valid_from_unix,omitempty"`
	ValidToUnix    int64  `json:"valid_to_unix,omitempty"`
}

// MemoryVersion is an immutable historical snapshot of a memory object.
type MemoryVersion struct {
	ObjectID      string `json:"object_id"`
	Version       int    `json:"version"`
	Title         string `json:"title"`
	Summary       string `json:"summary"`
	Body          string `json:"body"`
	Actor         string `json:"actor"`
	Reason        string `json:"reason,omitempty"`
	EventID       int64  `json:"event_id"`
	CreatedAt     string `json:"created_at"`
	ValidFromUnix int64  `json:"valid_from_unix,omitempty"`
	ValidToUnix   int64  `json:"valid_to_unix,omitempty"`
}

// MemoryRelation links two memory objects with a typed causal edge.
type MemoryRelation struct {
	FromID    string `json:"from_id"`
	ToID      string `json:"to_id"`
	RelType   string `json:"rel_type"`
	CreatedAt string `json:"created_at"`
}

// MemoryProvenance identifies where a memory originated.
type sensitiveRule struct {
	label string
	re    *regexp.Regexp
}

// sensitivePatterns catches credentials, tokens, private keys, and SSN-like PII before writing into chat.db.
var sensitivePatterns = []sensitiveRule{
	{"PEM private key", regexp.MustCompile(`-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----`)},
	{"Bearer/DPoP token", regexp.MustCompile(`(?i)\b(?:bearer|dpop)\s+[A-Za-z0-9._-]{24,}`)},
	{"JWT", regexp.MustCompile(`\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b`)},
	{"API secret key", regexp.MustCompile(`\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b`)},
	{"SSN pattern", regexp.MustCompile(`\b\d{3}-\d{2}-\d{4}\b`)},
}

// CheckSensitiveContent blocks obvious secrets and personal identifiers before they reach the database.
func CheckSensitiveContent(fields ...string) error {
	for _, f := range fields {
		for _, rule := range sensitivePatterns {
			if rule.re.MatchString(f) {
				return fmt.Errorf("%w (%s); keep secrets and personal data out of factory memory", ErrSensitiveData, rule.label)
			}
		}
	}
	return nil
}

type MemoryProvenance struct {
	EventID     int64  `json:"event_id"`
	ChannelID   int64  `json:"channel_id,omitempty"`
	ChannelName string `json:"channel_name,omitempty"`
	MessageID   int64  `json:"message_id,omitempty"`
	RunID       int64  `json:"run_id,omitempty"`
	IssueKey    string `json:"issue_key,omitempty"`
	CommitSHA   string `json:"commit_sha,omitempty"`
}

// Citation returns a short human-readable provenance label, e.g. "#ex-12 msg#41".
func (p MemoryProvenance) Citation() string {
	var parts []string
	if p.ChannelName != "" {
		parts = append(parts, "#"+p.ChannelName)
	}
	if p.MessageID > 0 {
		parts = append(parts, fmt.Sprintf("msg#%d", p.MessageID))
	}
	if p.IssueKey != "" {
		parts = append(parts, p.IssueKey)
	}
	if p.CommitSHA != "" {
		sha := p.CommitSHA
		if len(sha) > 8 {
			sha = sha[:8]
		}
		parts = append(parts, sha)
	}
	if len(parts) == 0 && p.EventID > 0 {
		return fmt.Sprintf("ev#%d", p.EventID)
	}
	return strings.Join(parts, " ")
}

// PolicyDecision explains why an actor was allowed or denied access to a canonical object.
type PolicyDecision struct {
	Allowed    bool   `json:"allowed"`
	Actor      string `json:"actor,omitempty"`
	Permission string `json:"permission,omitempty"`
	Scope      string `json:"scope,omitempty"`
	Visibility string `json:"visibility,omitempty"`
	GrantID    string `json:"grant_id,omitempty"`
	Reason     string `json:"reason"`
}

// RetrievalTrace records which retrieval plane surfaced a candidate, projection lag, and temporal hydration.
type RetrievalTrace struct {
	Plane           string  `json:"plane"` // canonical | fts | vector | fts+vector
	LexicalRank     int     `json:"lexical_rank,omitempty"`
	VectorScore     float64 `json:"vector_score,omitempty"`
	ProjectionLag   int64   `json:"projection_lag"`
	AsOfUnix        int64   `json:"as_of_unix,omitempty"`
	HydratedVersion int     `json:"hydrated_version"`
}

// MemoryEvidence is a hydrated canonical object bundled with provenance, edges, policy, and retrieval trace.
type MemoryEvidence struct {
	MemoryObject
	Provenance   MemoryProvenance `json:"provenance"`
	Policy       *PolicyDecision  `json:"policy,omitempty"`
	Trace        *RetrievalTrace  `json:"trace,omitempty"`
	Supersedes   []string         `json:"supersedes,omitempty"`
	SupersededBy string           `json:"superseded_by,omitempty"`
	Relations    []MemoryRelation `json:"relations,omitempty"`
	Versions     []MemoryVersion  `json:"versions,omitempty"`
}

// MemoryInput carries fields for recording, updating, or superseding a memory or artifact object.
type MemoryInput struct {
	ObjType    string
	Kind       string
	Scope      string
	PathPrefix string
	Title      string
	Summary    string
	Body       string
	Actor      string
	Owner      string
	Visibility string // shared (default) | restricted | private
	WriteMode  string // strict (default) | bounded | eventual
	ChannelID  int64
	MessageID  int64
	RunID      int64
	IssueKey   string
	CommitSHA  string
}

// MemoryQuery controls filtered, hybrid lexical+semantic, temporal, and policy-aware retrieval.
type MemoryQuery struct {
	Query          string
	Scopes         []string
	Kinds          []string
	ObjType        string
	Status         string // default: "active" unless IncludeHistory is true
	PathPrefix     string
	Actor          string // caller for collaboration access checks ("" = sponsor/unrestricted)
	AsOfUnix       int64  // optional point-in-time temporal validity timestamp
	IncludeHistory bool
	Limit          int
}

// WorkState is the canonical live state of one channel/story, separate from historical memories.
type WorkState struct {
	ChannelID       int64    `json:"channel_id"`
	IssueKey        string   `json:"issue_key"`
	Branch          string   `json:"branch"`
	Stage           string   `json:"stage"`
	Goal            string   `json:"goal"`
	OpenFindings    []string `json:"open_findings"`
	DecisionsMade   []string `json:"decisions_made"`
	LastGateSummary string   `json:"last_gate_summary"`
	LastHandoffBy   string   `json:"last_handoff_by"`
	LastEventID     int64    `json:"last_event_id"`
	UpdatedAt       string   `json:"updated_at"`
}

// BriefOptions configures bounded canonical brief selection for a wake turn.
type BriefOptions struct {
	ChannelID    int64
	ChannelName  string
	IssueKey     string
	Branch       string
	Actor        string
	RepoSlots    []string
	ChangedPaths []string
	RoleKinds    []string
	MaxItems     int
	MaxChars     int
}

// MemoryBrief is the bounded canonical context injected on cold/reset sessions.
type MemoryBrief struct {
	WorkState *WorkState       `json:"work_state,omitempty"`
	Memories  []MemoryEvidence `json:"memories,omitempty"`
	Truncated int              `json:"truncated,omitempty"`
}

// ValidateMemoryScope enforces explicit scope prefixes so retrieval filters stay deterministic.
func ValidateMemoryScope(scope string) (string, error) {
	scope = strings.TrimSpace(scope)
	if scope == "" {
		return "", errors.New("scope is required (project, repo:<slot>, issue:<key>, channel:<name>, agent:<id>)")
	}
	if scope == "project" {
		return scope, nil
	}
	prefix, rest, ok := strings.Cut(scope, ":")
	rest = strings.TrimSpace(rest)
	if !ok || rest == "" {
		return "", fmt.Errorf("invalid scope %q: use project, repo:<slot>, issue:<key>, channel:<name>, or agent:<id>", scope)
	}
	switch prefix {
	case "repo", "channel", "agent":
		return prefix + ":" + strings.ToLower(rest), nil
	case "issue":
		return "issue:" + strings.ToUpper(rest), nil
	default:
		return "", fmt.Errorf("invalid scope prefix %q: use project, repo:, issue:, channel:, or agent:", prefix)
	}
}

func normalizeSummary(summary, title, body string) string {
	s := strings.TrimSpace(summary)
	if s == "" {
		for _, line := range strings.Split(body, "\n") {
			line = strings.TrimSpace(line)
			if line != "" {
				s = line
				break
			}
		}
	}
	if s == "" {
		s = strings.TrimSpace(title)
	}
	s = strings.Join(strings.Fields(s), " ")
	if len(s) > maxSummaryChars {
		s = strings.TrimSpace(strings.ToValidUTF8(s[:maxSummaryChars-3], "")) + "..."
	}
	return s
}

func normalizeMemoryInput(in *MemoryInput) error {
	if in.ObjType == "" {
		in.ObjType = "memory"
	}
	if !slices.Contains(MemoryObjectTypes, in.ObjType) {
		return fmt.Errorf("obj_type must be one of: %s", strings.Join(MemoryObjectTypes, ", "))
	}
	if !slices.Contains(MemoryKinds, in.Kind) {
		return fmt.Errorf("kind must be one of: %s", strings.Join(MemoryKinds, ", "))
	}
	scope, err := ValidateMemoryScope(in.Scope)
	if err != nil {
		return err
	}
	in.Scope = scope
	in.PathPrefix = strings.TrimPrefix(strings.TrimSpace(in.PathPrefix), "./")
	in.Title = strings.TrimSpace(in.Title)
	in.Body = strings.TrimSpace(in.Body)
	if in.Title == "" && in.Body != "" {
		in.Title = normalizeSummary("", "", in.Body)
	}
	if in.Title == "" {
		return errors.New("title or body is required")
	}
	if in.Body == "" {
		in.Body = in.Title
	}
	in.Summary = normalizeSummary(in.Summary, in.Title, in.Body)
	if err := CheckSensitiveContent(in.Title, in.Summary, in.Body); err != nil {
		return err
	}
	in.Actor = strings.TrimSpace(in.Actor)
	if in.Actor == "" {
		in.Actor = "SYSTEM"
	}
	in.Owner = strings.TrimSpace(in.Owner)
	if in.Owner == "" {
		in.Owner = in.Actor
	}
	if in.Visibility == "" {
		in.Visibility = "shared"
	}
	in.Visibility = strings.ToLower(strings.TrimSpace(in.Visibility))
	if !slices.Contains(MemoryVisibilities, in.Visibility) {
		return fmt.Errorf("visibility must be one of: %s", strings.Join(MemoryVisibilities, ", "))
	}
	if in.WriteMode == "" {
		in.WriteMode = "strict"
	}
	in.WriteMode = strings.ToLower(strings.TrimSpace(in.WriteMode))
	if !slices.Contains(MemoryWriteModes, in.WriteMode) {
		return fmt.Errorf("write_mode must be one of: %s", strings.Join(MemoryWriteModes, ", "))
	}
	in.IssueKey = strings.ToUpper(strings.TrimSpace(in.IssueKey))
	in.CommitSHA = strings.TrimSpace(in.CommitSHA)
	return nil
}

func insertEventTx(tx *sql.Tx, ev MemoryEvent) (int64, error) {
	if ev.PayloadJSON == "" {
		ev.PayloadJSON = "{}"
	}
	if ev.CreatedAt == "" {
		ev.CreatedAt = Now()
	}
	if ev.CreatedUnix == 0 {
		ev.CreatedUnix = time.Now().Unix()
	}
	res, err := tx.Exec(`
		INSERT INTO memory_events
			(event_type, actor, object_id, channel_id, message_id, run_id, issue_key, commit_sha, caused_by_event_id, payload_json, created_at, created_unix)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		ev.EventType, ev.Actor, ev.ObjectID, ev.ChannelID, ev.MessageID, ev.RunID,
		ev.IssueKey, ev.CommitSHA, ev.CausedByEventID, ev.PayloadJSON, ev.CreatedAt, ev.CreatedUnix,
	)
	if err != nil {
		return 0, fmt.Errorf("insert memory event: %w", err)
	}
	return res.LastInsertId()
}

func upsertFTSTx(tx *sql.Tx, obj MemoryObject) error {
	if _, err := tx.Exec(`DELETE FROM memory_fts WHERE object_id = ?`, obj.ID); err != nil {
		return fmt.Errorf("delete memory_fts: %w", err)
	}
	if obj.Status != "active" {
		return nil
	}
	_, err := tx.Exec(
		`INSERT INTO memory_fts (object_id, scope, kind, path_prefix, title, summary, body) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		obj.ID, obj.Scope, obj.Kind, normalizeForFTS(obj.PathPrefix),
		normalizeForFTS(obj.Title), normalizeForFTS(obj.Summary), normalizeForFTS(obj.Body),
	)
	if err != nil {
		return fmt.Errorf("insert memory_fts: %w", err)
	}
	return nil
}

// RecordMemory appends a record event, materializes a canonical memory object, and updates FTS5 in one transaction.
func (s *Store) RecordMemory(in MemoryInput) (MemoryEvidence, error) {
	if err := normalizeMemoryInput(&in); err != nil {
		return MemoryEvidence{}, err
	}
	tx, err := s.db.Begin()
	if err != nil {
		return MemoryEvidence{}, err
	}
	defer tx.Rollback()

	obj, err := recordMemoryTx(tx, in, 0, "record", "")
	if err != nil {
		return MemoryEvidence{}, err
	}
	if err := tx.Commit(); err != nil {
		return MemoryEvidence{}, err
	}
	return s.GetMemory(obj.ID, false)
}

func recordMemoryTx(tx *sql.Tx, in MemoryInput, causedBy int64, eventType, reason string) (MemoryObject, error) {
	var seq, evSeq int64
	if err := tx.QueryRow(`SELECT COALESCE(MAX(seq), 0) FROM memory_objects`).Scan(&seq); err != nil {
		return MemoryObject{}, err
	}
	if err := tx.QueryRow(`SELECT COALESCE(MAX(CAST(SUBSTR(object_id, 5) AS INTEGER)), 0) FROM memory_events WHERE object_id LIKE 'MEM-%'`).Scan(&evSeq); err != nil {
		return MemoryObject{}, err
	}
	if evSeq > seq {
		seq = evSeq
	}
	seq++
	id := fmt.Sprintf("MEM-%d", seq)
	now, unix := Now(), time.Now().Unix()

	payload, _ := json.Marshal(map[string]any{
		"obj_type":    in.ObjType,
		"kind":        in.Kind,
		"scope":       in.Scope,
		"path_prefix": in.PathPrefix,
		"title":       in.Title,
		"summary":     in.Summary,
		"body":        in.Body,
		"owner":       in.Owner,
		"visibility":  in.Visibility,
		"reason":      reason,
	})
	eventID, err := insertEventTx(tx, MemoryEvent{
		EventType:       eventType,
		Actor:           in.Actor,
		ObjectID:        id,
		ChannelID:       in.ChannelID,
		MessageID:       in.MessageID,
		RunID:           in.RunID,
		IssueKey:        in.IssueKey,
		CommitSHA:       in.CommitSHA,
		CausedByEventID: causedBy,
		PayloadJSON:     string(payload),
		CreatedAt:       now,
		CreatedUnix:     unix,
	})
	if err != nil {
		return MemoryObject{}, err
	}

	obj := MemoryObject{
		ID:            id,
		ObjType:       in.ObjType,
		Kind:          in.Kind,
		Scope:         in.Scope,
		PathPrefix:    in.PathPrefix,
		Title:         in.Title,
		Summary:       in.Summary,
		Body:          in.Body,
		Status:        "active",
		Version:       1,
		CreatedBy:     in.Actor,
		Owner:         in.Owner,
		Visibility:    in.Visibility,
		SourceEventID: eventID,
		CreatedAt:     now,
		UpdatedAt:     now,
		LastUsedAt:    now,
		UpdatedUnix:   unix,
		ValidFromUnix: unix,
		ValidToUnix:   0,
	}
	if _, err := tx.Exec(`
		INSERT INTO memory_objects
			(id, seq, obj_type, kind, scope, path_prefix, title, summary, body, status, version, reinforce_count, created_by, owner, visibility, source_event_id, created_at, updated_at, last_used_at, updated_unix, valid_from_unix, valid_to_unix)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
		obj.ID, seq, obj.ObjType, obj.Kind, obj.Scope, obj.PathPrefix,
		obj.Title, obj.Summary, obj.Body, obj.Status, obj.Version,
		obj.CreatedBy, obj.Owner, obj.Visibility, obj.SourceEventID,
		obj.CreatedAt, obj.UpdatedAt, obj.LastUsedAt, obj.UpdatedUnix, obj.ValidFromUnix,
	); err != nil {
		return MemoryObject{}, fmt.Errorf("insert memory object: %w", err)
	}
	if _, err := tx.Exec(`
		INSERT INTO memory_versions (object_id, version, title, summary, body, actor, reason, event_id, created_at, valid_from_unix, valid_to_unix)
		VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
		obj.ID, obj.Title, obj.Summary, obj.Body, in.Actor, reason, eventID, now, unix,
	); err != nil {
		return MemoryObject{}, fmt.Errorf("insert memory version: %w", err)
	}
	if in.WriteMode == "" || in.WriteMode == "strict" {
		if err := projectObjectTx(tx, obj, eventID); err != nil {
			return MemoryObject{}, err
		}
	}
	return obj, nil
}

// SupersedeMemory replaces an existing memory with a new canonical object, marks the old one superseded,
// removes the old one from FTS5, and records a typed supersedes edge.
func (s *Store) SupersedeMemory(oldID string, in MemoryInput, reason string) (MemoryEvidence, error) {
	tx, err := s.db.Begin()
	if err != nil {
		return MemoryEvidence{}, err
	}
	defer tx.Rollback()

	old, err := getMemoryObject(tx, oldID)
	if err != nil {
		return MemoryEvidence{}, err
	}
	if old.Status == "superseded" {
		return MemoryEvidence{}, fmt.Errorf("%s is already superseded", old.ID)
	}
	if in.ObjType == "" {
		in.ObjType = old.ObjType
	}
	if in.Kind == "" {
		in.Kind = old.Kind
	}
	if in.Scope == "" {
		in.Scope = old.Scope
	}
	if in.PathPrefix == "" {
		in.PathPrefix = old.PathPrefix
	}
	if in.Title == "" {
		in.Title = old.Title
	}
	if err := normalizeMemoryInput(&in); err != nil {
		return MemoryEvidence{}, err
	}

	replacement, err := recordMemoryTx(tx, in, old.SourceEventID, "supersede", strings.TrimSpace(reason))
	if err != nil {
		return MemoryEvidence{}, err
	}
	now, unix := Now(), time.Now().Unix()
	if _, err := tx.Exec(`UPDATE memory_objects SET status = 'superseded', updated_at = ?, updated_unix = ?, valid_to_unix = ? WHERE id = ?`, now, unix, unix, old.ID); err != nil {
		return MemoryObjectToErr(err)
	}
	_, _ = tx.Exec(`UPDATE memory_versions SET valid_to_unix = ? WHERE object_id = ? AND valid_to_unix = 0`, unix, old.ID)
	old.Status = "superseded"
	if in.WriteMode == "" || in.WriteMode == "strict" {
		if err := projectObjectTx(tx, old, replacement.SourceEventID); err != nil {
			return MemoryEvidence{}, err
		}
	}
	if _, err := tx.Exec(
		`INSERT OR IGNORE INTO memory_relations (from_id, to_id, rel_type, created_at) VALUES (?, ?, 'supersedes', ?)`,
		replacement.ID, old.ID, now,
	); err != nil {
		return MemoryEvidence{}, fmt.Errorf("insert supersedes relation: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return MemoryEvidence{}, err
	}
	return s.GetMemory(replacement.ID, false)
}

func MemoryObjectToErr(err error) (MemoryEvidence, error) { return MemoryEvidence{}, err }

// SetMemoryLifecycle applies reinforce, archive, quarantine, or activate to a memory object.
func (s *Store) SetMemoryLifecycle(id, action, actor, reason string) (MemoryObject, error) {
	action = strings.ToLower(strings.TrimSpace(action))
	if !slices.Contains(MemoryActions, action) {
		return MemoryObject{}, fmt.Errorf("action must be one of: %s", strings.Join(MemoryActions, ", "))
	}
	actor = strings.TrimSpace(actor)
	if actor == "" {
		actor = "SYSTEM"
	}

	tx, err := s.db.Begin()
	if err != nil {
		return MemoryObject{}, err
	}
	defer tx.Rollback()

	obj, err := getMemoryObject(tx, id)
	if err != nil {
		return MemoryObject{}, err
	}
	now, unix := Now(), time.Now().Unix()
	payload, _ := json.Marshal(map[string]string{
		"action": action,
		"reason": strings.TrimSpace(reason),
	})
	evID, err := insertEventTx(tx, MemoryEvent{
		EventType:       "lifecycle",
		Actor:           actor,
		ObjectID:        obj.ID,
		CausedByEventID: obj.SourceEventID,
		PayloadJSON:     string(payload),
		CreatedAt:       now,
		CreatedUnix:     unix,
	})
	if err != nil {
		return MemoryObject{}, err
	}

	switch action {
	case "reinforce":
		obj.ReinforceCount++
		obj.LastUsedAt = now
		obj.UpdatedAt = now
		obj.UpdatedUnix = unix
		if _, err := tx.Exec(
			`UPDATE memory_objects SET reinforce_count = ?, last_used_at = ?, updated_at = ?, updated_unix = ? WHERE id = ?`,
			obj.ReinforceCount, obj.LastUsedAt, obj.UpdatedAt, obj.UpdatedUnix, obj.ID,
		); err != nil {
			return MemoryObject{}, err
		}
	case "archive":
		obj.Status = "archived"
		obj.ValidToUnix = unix
	case "quarantine":
		obj.Status = "quarantined"
		obj.ValidToUnix = unix
	case "activate":
		obj.Status = "active"
		obj.ValidToUnix = 0
	}
	if action != "reinforce" {
		obj.UpdatedAt = now
		obj.UpdatedUnix = unix
		if _, err := tx.Exec(
			`UPDATE memory_objects SET status = ?, updated_at = ?, updated_unix = ?, valid_to_unix = ? WHERE id = ?`,
			obj.Status, obj.UpdatedAt, obj.UpdatedUnix, obj.ValidToUnix, obj.ID,
		); err != nil {
			return MemoryObject{}, err
		}
		if err := projectObjectTx(tx, obj, evID); err != nil {
			return MemoryObject{}, err
		}
	}
	if err := tx.Commit(); err != nil {
		return MemoryObject{}, err
	}
	return obj, nil
}

// PurgeMemory hard-deletes a memory object, removes it from FTS5, and redacts its event log payloads
// (used by the sponsor for incident cleanup if sensitive data ever entered memory).
func (s *Store) PurgeMemory(id, actor, reason string) error {
	if strings.TrimSpace(actor) == "" {
		actor = "SYSTEM"
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	obj, err := getMemoryObject(tx, id)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(`DELETE FROM memory_fts WHERE object_id = ?`, obj.ID); err != nil {
		return err
	}
	if _, err := tx.Exec(`DELETE FROM memory_vectors WHERE object_id = ?`, obj.ID); err != nil {
		return err
	}
	if _, err := tx.Exec(`DELETE FROM memory_objects WHERE id = ?`, obj.ID); err != nil {
		return err
	}
	redacted, _ := json.Marshal(map[string]string{"purged_by": actor, "reason": strings.TrimSpace(reason)})
	if _, err := tx.Exec(`UPDATE memory_events SET payload_json = ? WHERE object_id = ?`, string(redacted), obj.ID); err != nil {
		return err
	}
	evID, err := insertEventTx(tx, MemoryEvent{
		EventType:   "purge",
		Actor:       actor,
		ObjectID:    obj.ID,
		PayloadJSON: string(redacted),
	})
	if err != nil {
		return err
	}
	if err := refitVectorsTx(tx, evID); err != nil {
		return err
	}
	if err := updateWatermarkTx(tx, "fts", evID); err != nil {
		return err
	}
	if err := updateWatermarkTx(tx, "vector", evID); err != nil {
		return err
	}
	return tx.Commit()
}

// LinkMemories records a typed relation between two existing memory objects.
func (s *Store) LinkMemories(fromID, toID, relType string) error {
	if !slices.Contains(MemoryRelTypes, relType) {
		return fmt.Errorf("relation type must be one of: %s", strings.Join(MemoryRelTypes, ", "))
	}
	a, err := getMemoryObject(s.db, fromID)
	if err != nil {
		return err
	}
	b, err := getMemoryObject(s.db, toID)
	if err != nil {
		return err
	}
	if a.ID == b.ID {
		return errors.New("a memory cannot link to itself")
	}
	_, err = s.db.Exec(
		`INSERT OR IGNORE INTO memory_relations (from_id, to_id, rel_type, created_at) VALUES (?, ?, ?, ?)`,
		a.ID, b.ID, relType, Now(),
	)
	return err
}

func getMemoryObject(q queryer, id string) (MemoryObject, error) {
	var o MemoryObject
	err := q.QueryRow(`
		SELECT id, obj_type, kind, scope, path_prefix, title, summary, body,
		       status, version, reinforce_count, created_by, COALESCE(NULLIF(owner, ''), created_by),
		       COALESCE(NULLIF(visibility, ''), 'shared'), source_event_id,
		       created_at, updated_at, last_used_at, updated_unix, valid_from_unix, valid_to_unix
		FROM memory_objects
		WHERE id = ? COLLATE NOCASE`, strings.TrimSpace(id)).Scan(
		&o.ID, &o.ObjType, &o.Kind, &o.Scope, &o.PathPrefix, &o.Title, &o.Summary, &o.Body,
		&o.Status, &o.Version, &o.ReinforceCount, &o.CreatedBy, &o.Owner,
		&o.Visibility, &o.SourceEventID,
		&o.CreatedAt, &o.UpdatedAt, &o.LastUsedAt, &o.UpdatedUnix, &o.ValidFromUnix, &o.ValidToUnix,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return o, fmt.Errorf("%w: %s", ErrNoMemory, id)
	}
	return o, err
}

// GetMemory hydrates a single canonical memory object with provenance, relations, policy, and optional version history.
func (s *Store) GetMemory(id string, includeHistory bool) (MemoryEvidence, error) {
	return s.GetMemoryAt(id, "", includeHistory, 0)
}

func (s *Store) hydrateMemory(obj MemoryObject, includeHistory bool) (MemoryEvidence, error) {
	ev := MemoryEvidence{MemoryObject: obj}
	var prov MemoryProvenance
	err := s.db.QueryRow(`
		SELECT e.id, e.channel_id, COALESCE(c.name, ''), e.message_id, e.run_id, e.issue_key, e.commit_sha
		FROM memory_events e
		LEFT JOIN channels c ON c.id = e.channel_id
		WHERE e.id = ?`, obj.SourceEventID).Scan(
		&prov.EventID, &prov.ChannelID, &prov.ChannelName, &prov.MessageID, &prov.RunID, &prov.IssueKey, &prov.CommitSHA,
	)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return ev, err
	}
	ev.Provenance = prov

	rows, err := s.db.Query(`
		SELECT from_id, to_id, rel_type, created_at
		FROM memory_relations
		WHERE from_id = ? OR to_id = ?
		ORDER BY created_at ASC`, obj.ID, obj.ID)
	if err != nil {
		return ev, err
	}
	defer rows.Close()
	for rows.Next() {
		var r MemoryRelation
		if err := rows.Scan(&r.FromID, &r.ToID, &r.RelType, &r.CreatedAt); err != nil {
			return ev, err
		}
		ev.Relations = append(ev.Relations, r)
		if r.RelType == "supersedes" {
			if strings.EqualFold(r.FromID, obj.ID) {
				ev.Supersedes = append(ev.Supersedes, r.ToID)
			} else if strings.EqualFold(r.ToID, obj.ID) {
				ev.SupersededBy = r.FromID
			}
		}
	}
	if err := rows.Err(); err != nil {
		return ev, err
	}

	if includeHistory {
		vrows, err := s.db.Query(`
			SELECT object_id, version, title, summary, body, actor, reason, event_id, created_at, valid_from_unix, valid_to_unix
			FROM memory_versions
			WHERE object_id = ?
			ORDER BY version DESC`, obj.ID)
		if err != nil {
			return ev, err
		}
		defer vrows.Close()
		for vrows.Next() {
			var v MemoryVersion
			if err := vrows.Scan(&v.ObjectID, &v.Version, &v.Title, &v.Summary, &v.Body, &v.Actor, &v.Reason, &v.EventID, &v.CreatedAt, &v.ValidFromUnix, &v.ValidToUnix); err != nil {
				return ev, err
			}
			ev.Versions = append(ev.Versions, v)
		}
		if err := vrows.Err(); err != nil {
			return ev, err
		}
	}
	return ev, nil
}

// buildFTSQuery safely tokenizes free-form input so special characters (hyphens, colons, quotes)
// never cause FTS5 parser errors.
func buildFTSQuery(raw string) string {
	fields := strings.FieldsFunc(raw, func(r rune) bool {
		return unicode.IsSpace(r) || r == '"' || r == '\'' || r == '(' || r == ')' || r == '*'
	})
	var quoted []string
	seen := map[string]bool{}
	for _, f := range fields {
		f = strings.TrimSpace(f)
		if f == "" {
			continue
		}
		parts := splitCodeTokens(f)
		if len(parts) > 1 {
			for _, p := range parts {
				if len(p) < 2 || seen[p] {
					continue
				}
				seen[p] = true
				quoted = append(quoted, `"`+strings.ReplaceAll(p, `"`, `""`)+`"`)
			}
			continue
		}
		low := strings.ToLower(f)
		if seen[low] {
			continue
		}
		seen[low] = true
		quoted = append(quoted, `"`+strings.ReplaceAll(f, `"`, `""`)+`"`)
	}
	return strings.Join(quoted, " ")
}

// LatestMemoryEventID returns the highest memory_events.id currently persisted (0 when empty).
func (s *Store) LatestMemoryEventID() (int64, error) {
	var id int64
	err := s.db.QueryRow(`SELECT COALESCE(MAX(id), 0) FROM memory_events`).Scan(&id)
	return id, err
}

// ListMemoryDeltasSince returns newly created or superseded active memories from other channels
// matching the given scopes, plus the latest memory_events.id to advance a session watermark.
func (s *Store) ListMemoryDeltasSince(afterEventID int64, scopes []string, excludeChannelID int64, limit int) ([]MemoryEvidence, int64, error) {
	latest, err := s.LatestMemoryEventID()
	if err != nil || latest <= afterEventID {
		return nil, latest, err
	}
	if limit <= 0 {
		limit = 5
	}
	if len(scopes) == 0 {
		scopes = []string{"project"}
	}
	placeholders := make([]string, len(scopes))
	args := []any{afterEventID, excludeChannelID}
	for i, sc := range scopes {
		placeholders[i] = "?"
		args = append(args, sc)
	}
	args = append(args, limit)

	rows, err := s.db.Query(`
		SELECT m.id, m.obj_type, m.kind, m.scope, m.path_prefix, m.title, m.summary, m.body,
		       m.status, m.version, m.reinforce_count, m.created_by, COALESCE(NULLIF(m.owner, ''), m.created_by),
		       COALESCE(NULLIF(m.visibility, ''), 'shared'), m.source_event_id,
		       m.created_at, m.updated_at, m.last_used_at, m.updated_unix, m.valid_from_unix, m.valid_to_unix
		FROM memory_objects m
		JOIN memory_events e ON e.id = m.source_event_id
		WHERE m.status = 'active'
		  AND m.obj_type = 'memory'
		  AND e.id > ?
		  AND e.channel_id != ?
		  AND m.scope IN (`+strings.Join(placeholders, ",")+`)
		ORDER BY e.id ASC
		LIMIT ?`, args...)
	if err != nil {
		return nil, latest, fmt.Errorf("list memory deltas: %w", err)
	}
	var objs []MemoryObject
	for rows.Next() {
		var o MemoryObject
		if err := rows.Scan(
			&o.ID, &o.ObjType, &o.Kind, &o.Scope, &o.PathPrefix, &o.Title, &o.Summary, &o.Body,
			&o.Status, &o.Version, &o.ReinforceCount, &o.CreatedBy, &o.Owner,
			&o.Visibility, &o.SourceEventID,
			&o.CreatedAt, &o.UpdatedAt, &o.LastUsedAt, &o.UpdatedUnix, &o.ValidFromUnix, &o.ValidToUnix,
		); err != nil {
			rows.Close()
			return nil, latest, err
		}
		objs = append(objs, o)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, latest, err
	}
	rows.Close()

	out := make([]MemoryEvidence, 0, len(objs))
	for _, o := range objs {
		ev, err := s.hydrateMemory(o, false)
		if err != nil {
			return nil, latest, err
		}
		out = append(out, ev)
	}
	return out, latest, nil
}

// UpsertWorkState records a state_update event and updates the canonical live WorkState for a channel.
// Empty string / nil fields preserve the existing value so partial deterministic hooks never wipe fields.
func (s *Store) UpsertWorkState(patch WorkState, actor, eventType string, msgID, runID int64) (WorkState, error) {
	if patch.ChannelID <= 0 {
		return WorkState{}, errors.New("channel_id is required for work state")
	}
	if err := CheckSensitiveContent(patch.Goal, patch.LastGateSummary, strings.Join(patch.OpenFindings, " "), strings.Join(patch.DecisionsMade, " ")); err != nil {
		return WorkState{}, err
	}
	if strings.TrimSpace(actor) == "" {
		actor = "SYSTEM"
	}
	if strings.TrimSpace(eventType) == "" {
		eventType = "state_update"
	}

	tx, err := s.db.Begin()
	if err != nil {
		return WorkState{}, err
	}
	defer tx.Rollback()

	cur, found, err := getWorkStateTx(tx, patch.ChannelID)
	if err != nil {
		return WorkState{}, err
	}
	if !found {
		cur = WorkState{
			ChannelID:     patch.ChannelID,
			OpenFindings:  []string{},
			DecisionsMade: []string{},
		}
	}
	if patch.IssueKey != "" {
		cur.IssueKey = strings.ToUpper(strings.TrimSpace(patch.IssueKey))
	}
	if patch.Branch != "" {
		cur.Branch = strings.TrimSpace(patch.Branch)
	}
	if patch.Stage != "" {
		cur.Stage = strings.TrimSpace(patch.Stage)
	}
	if patch.Goal != "" {
		cur.Goal = strings.TrimSpace(patch.Goal)
	}
	if patch.OpenFindings != nil {
		cur.OpenFindings = dedupeTrim(patch.OpenFindings, 10)
	}
	if patch.DecisionsMade != nil {
		cur.DecisionsMade = dedupeTrim(patch.DecisionsMade, 10)
	}
	if patch.LastGateSummary != "" {
		cur.LastGateSummary = strings.TrimSpace(patch.LastGateSummary)
	}
	if patch.LastHandoffBy != "" {
		cur.LastHandoffBy = strings.TrimSpace(patch.LastHandoffBy)
	}

	now, unix := Now(), time.Now().Unix()
	payload, _ := json.Marshal(cur)
	eventID, err := insertEventTx(tx, MemoryEvent{
		EventType:   eventType,
		Actor:       actor,
		ChannelID:   cur.ChannelID,
		MessageID:   msgID,
		RunID:       runID,
		IssueKey:    cur.IssueKey,
		PayloadJSON: string(payload),
		CreatedAt:   now,
		CreatedUnix: unix,
	})
	if err != nil {
		return WorkState{}, err
	}
	cur.LastEventID = eventID
	cur.UpdatedAt = now

	findingsJSON, _ := json.Marshal(cur.OpenFindings)
	decisionsJSON, _ := json.Marshal(cur.DecisionsMade)
	if _, err := tx.Exec(`
		INSERT INTO work_states
			(channel_id, issue_key, branch, stage, goal, open_findings, decisions_made, last_gate_summary, last_handoff_by, last_event_id, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(channel_id) DO UPDATE SET
			issue_key = excluded.issue_key,
			branch = excluded.branch,
			stage = excluded.stage,
			goal = excluded.goal,
			open_findings = excluded.open_findings,
			decisions_made = excluded.decisions_made,
			last_gate_summary = excluded.last_gate_summary,
			last_handoff_by = excluded.last_handoff_by,
			last_event_id = excluded.last_event_id,
			updated_at = excluded.updated_at`,
		cur.ChannelID, cur.IssueKey, cur.Branch, cur.Stage, cur.Goal,
		string(findingsJSON), string(decisionsJSON),
		cur.LastGateSummary, cur.LastHandoffBy, cur.LastEventID, cur.UpdatedAt,
	); err != nil {
		return WorkState{}, fmt.Errorf("upsert work state: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return WorkState{}, err
	}
	return cur, nil
}

func dedupeTrim(items []string, capMax int) []string {
	seen := map[string]bool{}
	out := make([]string, 0, len(items))
	for _, s := range items {
		s = strings.TrimSpace(s)
		if s == "" || seen[s] {
			continue
		}
		seen[s] = true
		out = append(out, s)
	}
	if capMax > 0 && len(out) > capMax {
		out = out[len(out)-capMax:]
	}
	return out
}

func getWorkStateTx(q queryer, channelID int64) (WorkState, bool, error) {
	var ws WorkState
	var findingsRaw, decisionsRaw string
	err := q.QueryRow(`
		SELECT channel_id, issue_key, branch, stage, goal, open_findings, decisions_made,
		       last_gate_summary, last_handoff_by, last_event_id, updated_at
		FROM work_states
		WHERE channel_id = ?`, channelID).Scan(
		&ws.ChannelID, &ws.IssueKey, &ws.Branch, &ws.Stage, &ws.Goal,
		&findingsRaw, &decisionsRaw, &ws.LastGateSummary, &ws.LastHandoffBy,
		&ws.LastEventID, &ws.UpdatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return WorkState{}, false, nil
	}
	if err != nil {
		return WorkState{}, false, err
	}
	_ = json.Unmarshal([]byte(findingsRaw), &ws.OpenFindings)
	_ = json.Unmarshal([]byte(decisionsRaw), &ws.DecisionsMade)
	if ws.OpenFindings == nil {
		ws.OpenFindings = []string{}
	}
	if ws.DecisionsMade == nil {
		ws.DecisionsMade = []string{}
	}
	return ws, true, nil
}

// GetWorkState returns the canonical WorkState for a channel.
func (s *Store) GetWorkState(channelID int64) (WorkState, bool, error) {
	return getWorkStateTx(s.db, channelID)
}

// ChannelIDByBranch returns the most recent open channel bound to branch, if any.
func (s *Store) ChannelIDByBranch(branch string) (int64, bool, error) {
	branch = strings.TrimSpace(branch)
	if branch == "" {
		return 0, false, nil
	}
	var id int64
	err := s.db.QueryRow(`SELECT id FROM channels WHERE branch = ? AND archived = 0 ORDER BY id DESC LIMIT 1`, branch).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, false, nil
	}
	return id, err == nil, err
}

// ChannelIDByIssue returns the open channel matching an issue key prefix (e.g. "ex-12" or "ex-12-...").
func (s *Store) ChannelIDByIssue(issueKey string) (int64, bool, error) {
	key := strings.ToLower(strings.TrimSpace(issueKey))
	if key == "" {
		return 0, false, nil
	}
	var id int64
	err := s.db.QueryRow(
		`SELECT id FROM channels WHERE archived = 0 AND (name = ? OR name LIKE ?) ORDER BY id DESC LIMIT 1`,
		key, key+"-%",
	).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, false, nil
	}
	return id, err == nil, err
}

// SelectBrief returns a hard-capped canonical context brief (WorkState + scored active Memories)
// for a cold or reset agent session.
func (s *Store) SelectBrief(opts BriefOptions) (MemoryBrief, error) {
	maxItems := opts.MaxItems
	if maxItems <= 0 {
		maxItems = defaultBriefMaxItems
	}
	maxChars := opts.MaxChars
	if maxChars <= 0 {
		maxChars = defaultBriefMaxChars
	}

	var brief MemoryBrief
	if opts.ChannelID > 0 {
		if ws, ok, err := s.GetWorkState(opts.ChannelID); err == nil && ok {
			brief.WorkState = &ws
		}
	}

	allowedScopes := []string{"project"}
	if opts.IssueKey != "" {
		allowedScopes = append(allowedScopes, "issue:"+strings.ToUpper(opts.IssueKey))
	}
	if opts.ChannelName != "" {
		allowedScopes = append(allowedScopes, "channel:"+strings.ToLower(opts.ChannelName))
	}
	repoSet := map[string]bool{}
	for _, slot := range opts.RepoSlots {
		slot = strings.ToLower(strings.TrimSpace(slot))
		if slot != "" && !repoSet[slot] {
			repoSet[slot] = true
			allowedScopes = append(allowedScopes, "repo:"+slot)
		}
	}

	candidates, err := s.QueryMemories(MemoryQuery{
		ObjType: "memory",
		Status:  "active",
		Scopes:  allowedScopes,
		Actor:   opts.Actor,
		Limit:   200,
	})
	if err != nil {
		return brief, err
	}

	nowUnix := time.Now().Unix()
	type scored struct {
		ev    MemoryEvidence
		score int
	}
	list := make([]scored, 0, len(candidates))
	for _, ev := range candidates {
		score := 0
		switch {
		case strings.HasPrefix(ev.Scope, "issue:"):
			score += 40
		case strings.HasPrefix(ev.Scope, "channel:"):
			score += 35
		case strings.HasPrefix(ev.Scope, "repo:"):
			score += 30
		case ev.Scope == "project":
			score += 20
		}
		if ev.PathPrefix != "" && matchesAnyPath(ev.PathPrefix, opts.ChangedPaths) {
			score += 25
		} else if ev.PathPrefix != "" && len(opts.ChangedPaths) > 0 {
			// Path-scoped memory for untouched paths gets deprioritized instead of eating brief budget.
			score -= 10
		}
		if len(opts.RoleKinds) > 0 && slices.Contains(opts.RoleKinds, ev.Kind) {
			score += 15
		}
		score += min(ev.ReinforceCount*4, 20)
		if ev.UpdatedUnix > 0 {
			ageDays := int((nowUnix - ev.UpdatedUnix) / 86400)
			if ageDays > 14 {
				score -= min((ageDays-14)/7, 15)
			}
		}
		list = append(list, scored{ev: ev, score: score})
	}
	sort.SliceStable(list, func(i, j int) bool {
		if list[i].score != list[j].score {
			return list[i].score > list[j].score
		}
		return list[i].ev.SourceEventID > list[j].ev.SourceEventID
	})

	usedChars := 0
	if brief.WorkState != nil {
		usedChars += len(brief.WorkState.Goal) + len(brief.WorkState.LastGateSummary) + 200
	}
	now := Now()
	for _, item := range list {
		if len(brief.Memories) >= maxItems {
			brief.Truncated++
			continue
		}
		lineCost := len(item.ev.ID) + len(item.ev.Kind) + len(item.ev.Scope) + len(item.ev.PathPrefix) + len(item.ev.Summary) + 48
		if usedChars+lineCost > maxChars && len(brief.Memories) > 0 {
			brief.Truncated++
			continue
		}
		usedChars += lineCost
		brief.Memories = append(brief.Memories, item.ev)
		_, _ = s.db.Exec(`UPDATE memory_objects SET last_used_at = ? WHERE id = ?`, now, item.ev.ID)
	}
	return brief, nil
}

func matchesAnyPath(prefix string, paths []string) bool {
	prefix = strings.TrimPrefix(strings.TrimSpace(prefix), "./")
	if prefix == "" {
		return false
	}
	for _, p := range paths {
		p = strings.TrimPrefix(strings.TrimSpace(p), "./")
		if strings.HasPrefix(p, prefix) {
			return true
		}
	}
	return false
}

// ExportMemories writes active and historical canonical memory objects + provenance as JSONL for portability.
func (s *Store) ExportMemories(w io.Writer) (int, error) {
	items, err := s.QueryMemories(MemoryQuery{IncludeHistory: true, Limit: 10000})
	if err != nil {
		return 0, err
	}
	// Export oldest-first so superseding chains replay naturally on import.
	slices.Reverse(items)
	enc := json.NewEncoder(w)
	for _, item := range items {
		if err := enc.Encode(item); err != nil {
			return 0, err
		}
	}
	return len(items), nil
}

// ImportMemories reads JSONL produced by ExportMemories and records any active memories not already present
// (matched by scope + kind + title to keep imports idempotent).
func (s *Store) ImportMemories(r io.Reader, actor string) (int, error) {
	if strings.TrimSpace(actor) == "" {
		actor = "import"
	}
	sc := bufio.NewScanner(r)
	sc.Buffer(make([]byte, 64<<10), 4<<20)
	imported := 0
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" {
			continue
		}
		var item MemoryEvidence
		if err := json.Unmarshal([]byte(line), &item); err != nil {
			return imported, fmt.Errorf("parse jsonl: %w", err)
		}
		if item.Status != "active" {
			continue
		}
		var exists bool
		if err := s.db.QueryRow(
			`SELECT EXISTS(SELECT 1 FROM memory_objects WHERE status = 'active' AND scope = ? AND kind = ? AND title = ?)`,
			item.Scope, item.Kind, item.Title,
		).Scan(&exists); err != nil {
			return imported, err
		}
		if exists {
			continue
		}
		_, err := s.RecordMemory(MemoryInput{
			ObjType:    item.ObjType,
			Kind:       item.Kind,
			Scope:      item.Scope,
			PathPrefix: item.PathPrefix,
			Title:      item.Title,
			Summary:    item.Summary,
			Body:       item.Body,
			Actor:      actor,
			IssueKey:   item.Provenance.IssueKey,
			CommitSHA:  item.Provenance.CommitSHA,
		})
		if err != nil {
			return imported, err
		}
		imported++
	}
	return imported, sc.Err()
}
