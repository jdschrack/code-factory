package store

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"sort"
	"strings"
	"time"
)

// ProjectionStatus reports observable consistency lag across derived retrieval planes.
type ProjectionStatus struct {
	LatestEventID     int64 `json:"latest_event_id"`
	FTSLastEventID    int64 `json:"fts_last_event_id"`
	VectorLastEventID int64 `json:"vector_last_event_id"`
	FTSLag            int64 `json:"fts_lag"`
	VectorLag         int64 `json:"vector_lag"`
}

// MemoryGrant is a collaboration sharing contract granting an agent/grantee access to an object or scope.
type MemoryGrant struct {
	ID          string `json:"id"`
	TargetType  string `json:"target_type"` // object | scope
	TargetID    string `json:"target_id"`
	Grantee     string `json:"grantee"`    // agent:<id> | <DISPLAY> | *
	Permission  string `json:"permission"` // read | write | supersede
	GrantedBy   string `json:"granted_by"`
	Reason      string `json:"reason,omitempty"`
	ExpiresUnix int64  `json:"expires_unix,omitempty"`
	Revoked     bool   `json:"revoked"`
	EventID     int64  `json:"event_id"`
	CreatedAt   string `json:"created_at"`
}

// GrantInput carries fields for creating a sharing grant.
type GrantInput struct {
	TargetType  string
	TargetID    string
	Grantee     string
	Permission  string
	GrantedBy   string
	Reason      string
	ExpiresUnix int64
}

func loadProjectedActiveObjectsTx(tx *sql.Tx) ([]MemoryObject, error) {
	rows, err := tx.Query(`
		SELECT o.id, o.obj_type, o.kind, o.scope, o.path_prefix, o.title, o.summary, o.body,
		       o.status, o.version, o.reinforce_count, o.created_by, COALESCE(NULLIF(o.owner, ''), o.created_by),
		       COALESCE(NULLIF(o.visibility, ''), 'shared'), o.source_event_id,
		       o.created_at, o.updated_at, o.last_used_at, o.updated_unix, o.valid_from_unix, o.valid_to_unix
		FROM memory_objects o
		WHERE o.status = 'active'
		  AND o.id IN (SELECT object_id FROM memory_fts)
		ORDER BY o.seq ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []MemoryObject
	for rows.Next() {
		var o MemoryObject
		if err := rows.Scan(
			&o.ID, &o.ObjType, &o.Kind, &o.Scope, &o.PathPrefix, &o.Title, &o.Summary, &o.Body,
			&o.Status, &o.Version, &o.ReinforceCount, &o.CreatedBy, &o.Owner,
			&o.Visibility, &o.SourceEventID,
			&o.CreatedAt, &o.UpdatedAt, &o.LastUsedAt, &o.UpdatedUnix, &o.ValidFromUnix, &o.ValidToUnix,
		); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, rows.Err()
}

func refitVectorsTx(tx *sql.Tx, eventID int64) error {
	active, err := loadProjectedActiveObjectsTx(tx)
	if err != nil {
		return fmt.Errorf("load active memories for vector fit: %w", err)
	}
	if _, err := tx.Exec(`DELETE FROM memory_vectors`); err != nil {
		return fmt.Errorf("clear memory_vectors: %w", err)
	}
	nowUnix := time.Now().Unix()
	if len(active) == 0 {
		return saveVectorModelTx(tx, nil, nowUnix)
	}
	model, vecs, err := FitVectorModel(active, eventID)
	if err != nil {
		return err
	}
	if model == nil {
		return saveVectorModelTx(tx, nil, nowUnix)
	}
	for _, o := range active {
		v, ok := vecs[o.ID]
		if !ok || len(v) == 0 {
			continue
		}
		if _, err := tx.Exec(`
			INSERT INTO memory_vectors (object_id, model, dims, vector_blob, event_id, updated_unix)
			VALUES (?, ?, ?, ?, ?, ?)`,
			o.ID, model.Model, model.Dims, EncodeVector(v), eventID, nowUnix,
		); err != nil {
			return fmt.Errorf("insert memory_vectors: %w", err)
		}
	}
	return saveVectorModelTx(tx, model, nowUnix)
}

func upsertVectorTx(tx *sql.Tx, obj MemoryObject, eventID int64) error {
	var projectedCount int
	_ = tx.QueryRow(`SELECT COUNT(*) FROM memory_fts`).Scan(&projectedCount)

	existing, err := loadVectorModel(tx)
	if err != nil {
		existing = nil
	}
	needRefit := existing == nil ||
		projectedCount <= VectorRefitDocLimit ||
		absInt(projectedCount-existing.DocCount) >= VectorRefitDelta

	if needRefit {
		return refitVectorsTx(tx, eventID)
	}
	if _, err := tx.Exec(`DELETE FROM memory_vectors WHERE object_id = ?`, obj.ID); err != nil {
		return fmt.Errorf("delete memory_vectors: %w", err)
	}
	if obj.Status != "active" {
		return nil
	}
	vec, ok := existing.TransformText(BuildVectorDocument(obj))
	if !ok {
		return refitVectorsTx(tx, eventID)
	}
	_, err = tx.Exec(`
		INSERT INTO memory_vectors (object_id, model, dims, vector_blob, event_id, updated_unix)
		VALUES (?, ?, ?, ?, ?, ?)`,
		obj.ID, existing.Model, existing.Dims, EncodeVector(vec), eventID, time.Now().Unix(),
	)
	if err != nil {
		return fmt.Errorf("insert memory_vectors: %w", err)
	}
	return nil
}

func absInt(v int) int {
	if v < 0 {
		return -v
	}
	return v
}

func (s *Store) loadCachedVectorModel() (*VectorModel, error) {
	var evID, upd int64
	err := s.db.QueryRow(`SELECT event_id, updated_unix FROM memory_vector_models WHERE name = 'active'`).Scan(&evID, &upd)
	if errors.Is(err, sql.ErrNoRows) {
		s.vecMu.Lock()
		s.vecModel = nil
		s.vecMu.Unlock()
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	s.vecMu.RLock()
	cached := s.vecModel
	s.vecMu.RUnlock()
	if cached != nil && cached.EventID == evID && cached.UpdatedAt == upd {
		return cached, nil
	}
	loaded, err := loadVectorModel(s.db)
	if err != nil {
		return nil, err
	}
	s.vecMu.Lock()
	s.vecModel = loaded
	s.vecMu.Unlock()
	return loaded, nil
}

func updateWatermarkTx(tx *sql.Tx, name string, eventID int64) error {
	_, err := tx.Exec(`
		INSERT INTO projection_watermarks (projection_name, last_event_id, updated_unix)
		VALUES (?, ?, ?)
		ON CONFLICT(projection_name) DO UPDATE SET
			last_event_id = MAX(last_event_id, excluded.last_event_id),
			updated_unix = excluded.updated_unix`,
		name, eventID, time.Now().Unix(),
	)
	return err
}

func projectObjectTx(tx *sql.Tx, obj MemoryObject, eventID int64) error {
	if err := upsertFTSTx(tx, obj); err != nil {
		return err
	}
	if err := upsertVectorTx(tx, obj, eventID); err != nil {
		return err
	}
	if err := updateWatermarkTx(tx, "fts", eventID); err != nil {
		return err
	}
	return updateWatermarkTx(tx, "vector", eventID)
}

// ProjectionLag returns the current visibility watermark and lag for both derived search planes
// across indexable canonical memory events.
func (s *Store) ProjectionLag() (ProjectionStatus, error) {
	var latest int64
	if err := s.db.QueryRow(`
		SELECT COALESCE(MAX(id), 0)
		FROM memory_events
		WHERE event_type IN ('record', 'update_version', 'supersede', 'compress', 'lifecycle', 'purge')`).Scan(&latest); err != nil {
		return ProjectionStatus{}, err
	}
	st := ProjectionStatus{LatestEventID: latest}
	_ = s.db.QueryRow(`SELECT COALESCE(last_event_id, 0) FROM projection_watermarks WHERE projection_name = 'fts'`).Scan(&st.FTSLastEventID)
	_ = s.db.QueryRow(`SELECT COALESCE(last_event_id, 0) FROM projection_watermarks WHERE projection_name = 'vector'`).Scan(&st.VectorLastEventID)
	if latest > st.FTSLastEventID {
		st.FTSLag = latest - st.FTSLastEventID
	}
	if latest > st.VectorLastEventID {
		st.VectorLag = latest - st.VectorLastEventID
	}
	return st, nil
}

// ProjectPending catches up asynchronous (bounded/eventual) writes into FTS5 and memory_vectors.
func (s *Store) ProjectPending(limit int) (int, error) {
	if limit <= 0 {
		limit = 200
	}
	lag, err := s.ProjectionLag()
	if err != nil {
		return 0, err
	}
	minWatermark := min(lag.FTSLastEventID, lag.VectorLastEventID)
	if lag.LatestEventID <= minWatermark {
		return 0, nil
	}
	tx, err := s.db.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	rows, err := tx.Query(`
		SELECT DISTINCT object_id, MAX(id)
		FROM memory_events
		WHERE id > ? AND object_id != ''
		GROUP BY object_id
		ORDER BY MAX(id) ASC
		LIMIT ?`, minWatermark, limit)
	if err != nil {
		return 0, err
	}
	type pending struct {
		objID   string
		eventID int64
	}
	var list []pending
	for rows.Next() {
		var p pending
		if err := rows.Scan(&p.objID, &p.eventID); err != nil {
			rows.Close()
			return 0, err
		}
		list = append(list, p)
	}
	rows.Close()

	maxProjected := minWatermark
	projected := 0
	for _, p := range list {
		obj, err := getMemoryObject(tx, p.objID)
		if errors.Is(err, ErrNoMemory) {
			_, _ = tx.Exec(`DELETE FROM memory_fts WHERE object_id = ?`, p.objID)
			_, _ = tx.Exec(`DELETE FROM memory_vectors WHERE object_id = ?`, p.objID)
		} else if err != nil {
			return 0, err
		} else {
			if err := upsertFTSTx(tx, obj); err != nil {
				return 0, err
			}
			projected++
		}
		if p.eventID > maxProjected {
			maxProjected = p.eventID
		}
	}
	if len(list) < limit {
		maxProjected = lag.LatestEventID
	}
	if err := refitVectorsTx(tx, maxProjected); err != nil {
		return 0, err
	}
	if err := updateWatermarkTx(tx, "fts", maxProjected); err != nil {
		return 0, err
	}
	if err := updateWatermarkTx(tx, "vector", maxProjected); err != nil {
		return 0, err
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return projected, nil
}

// UpdateMemory creates an in-place version increment (v2, v3, ...) on an existing canonical object,
// closing the previous version's temporal validity window and recording an update_version event.
func (s *Store) UpdateMemory(id string, in MemoryInput, reason string) (MemoryEvidence, error) {
	tx, err := s.db.Begin()
	if err != nil {
		return MemoryEvidence{}, err
	}
	defer tx.Rollback()

	cur, err := getMemoryObject(tx, id)
	if err != nil {
		return MemoryEvidence{}, err
	}
	if cur.Status != "active" {
		return MemoryEvidence{}, fmt.Errorf("%s has status %s and cannot be updated in place", cur.ID, cur.Status)
	}
	if in.ObjType == "" {
		in.ObjType = cur.ObjType
	}
	if in.Kind == "" {
		in.Kind = cur.Kind
	}
	if in.Scope == "" {
		in.Scope = cur.Scope
	}
	if in.PathPrefix == "" {
		in.PathPrefix = cur.PathPrefix
	}
	if in.Title == "" {
		in.Title = cur.Title
	}
	if in.Owner == "" {
		in.Owner = cur.Owner
	}
	if in.Visibility == "" {
		in.Visibility = cur.Visibility
	}
	if err := normalizeMemoryInput(&in); err != nil {
		return MemoryEvidence{}, err
	}

	now, unix := Now(), time.Now().Unix()
	nextVer := cur.Version + 1
	payload, _ := json.Marshal(map[string]any{
		"version":     nextVer,
		"kind":        in.Kind,
		"scope":       in.Scope,
		"path_prefix": in.PathPrefix,
		"title":       in.Title,
		"summary":     in.Summary,
		"body":        in.Body,
		"visibility":  in.Visibility,
		"reason":      strings.TrimSpace(reason),
	})
	eventID, err := insertEventTx(tx, MemoryEvent{
		EventType:       "update_version",
		Actor:           in.Actor,
		ObjectID:        cur.ID,
		ChannelID:       in.ChannelID,
		MessageID:       in.MessageID,
		RunID:           in.RunID,
		IssueKey:        in.IssueKey,
		CommitSHA:       in.CommitSHA,
		CausedByEventID: cur.SourceEventID,
		PayloadJSON:     string(payload),
		CreatedAt:       now,
		CreatedUnix:     unix,
	})
	if err != nil {
		return MemoryEvidence{}, err
	}

	if _, err := tx.Exec(`UPDATE memory_versions SET valid_to_unix = ? WHERE object_id = ? AND valid_to_unix = 0`, unix, cur.ID); err != nil {
		return MemoryEvidence{}, err
	}
	if _, err := tx.Exec(`
		INSERT INTO memory_versions (object_id, version, title, summary, body, actor, reason, event_id, created_at, valid_from_unix, valid_to_unix)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
		cur.ID, nextVer, in.Title, in.Summary, in.Body, in.Actor, strings.TrimSpace(reason), eventID, now, unix,
	); err != nil {
		return MemoryEvidence{}, err
	}

	cur.Kind = in.Kind
	cur.Scope = in.Scope
	cur.PathPrefix = in.PathPrefix
	cur.Title = in.Title
	cur.Summary = in.Summary
	cur.Body = in.Body
	cur.Visibility = in.Visibility
	cur.Version = nextVer
	cur.UpdatedAt = now
	cur.UpdatedUnix = unix

	if _, err := tx.Exec(`
		UPDATE memory_objects
		SET kind = ?, scope = ?, path_prefix = ?, title = ?, summary = ?, body = ?, visibility = ?, version = ?, updated_at = ?, updated_unix = ?
		WHERE id = ?`,
		cur.Kind, cur.Scope, cur.PathPrefix, cur.Title, cur.Summary, cur.Body, cur.Visibility, cur.Version, cur.UpdatedAt, cur.UpdatedUnix, cur.ID,
	); err != nil {
		return MemoryEvidence{}, err
	}
	if in.WriteMode == "" || in.WriteMode == "strict" {
		if err := projectObjectTx(tx, cur, eventID); err != nil {
			return MemoryEvidence{}, err
		}
	}
	if err := tx.Commit(); err != nil {
		return MemoryEvidence{}, err
	}
	return s.GetMemory(cur.ID, true)
}

// GetMemoryAt hydrates a canonical object for actor, optionally at a historical point in time (asOfUnix > 0),
// attaching PolicyDecision and RetrievalTrace metadata.
func (s *Store) GetMemoryAt(id, actor string, includeHistory bool, asOfUnix int64) (MemoryEvidence, error) {
	obj, err := getMemoryObject(s.db, id)
	if err != nil {
		return MemoryEvidence{}, err
	}
	policy, err := s.EvaluateAccess(obj, actor, "read", time.Now().Unix())
	if err != nil {
		return MemoryEvidence{}, err
	}
	if !policy.Allowed {
		return MemoryEvidence{}, fmt.Errorf("%w: %s (%s)", ErrAccessDenied, obj.ID, policy.Reason)
	}
	if asOfUnix > 0 {
		var ok bool
		obj, ok, err = s.hydrateVersionAt(obj, asOfUnix)
		if err != nil {
			return MemoryEvidence{}, err
		}
		if !ok {
			return MemoryEvidence{}, fmt.Errorf("%w: %s not valid at %d", ErrNoMemory, id, asOfUnix)
		}
	}
	ev, err := s.hydrateMemory(obj, includeHistory)
	if err != nil {
		return MemoryEvidence{}, err
	}
	lag, _ := s.ProjectionLag()
	ev.Policy = &policy
	ev.Trace = &RetrievalTrace{
		Plane:           "canonical",
		ProjectionLag:   max(lag.FTSLag, lag.VectorLag),
		AsOfUnix:        asOfUnix,
		HydratedVersion: ev.Version,
	}
	return ev, nil
}

func (s *Store) hydrateVersionAt(obj MemoryObject, asOfUnix int64) (MemoryObject, bool, error) {
	var v MemoryVersion
	err := s.db.QueryRow(`
		SELECT object_id, version, title, summary, body, actor, reason, event_id, created_at, valid_from_unix, valid_to_unix
		FROM memory_versions
		WHERE object_id = ?
		  AND valid_from_unix <= ?
		  AND (valid_to_unix = 0 OR valid_to_unix > ?)
		ORDER BY version DESC
		LIMIT 1`, obj.ID, asOfUnix, asOfUnix).Scan(
		&v.ObjectID, &v.Version, &v.Title, &v.Summary, &v.Body, &v.Actor, &v.Reason, &v.EventID, &v.CreatedAt, &v.ValidFromUnix, &v.ValidToUnix,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return obj, false, nil
	}
	if err != nil {
		return obj, false, err
	}
	obj.Version = v.Version
	obj.Title = v.Title
	obj.Summary = v.Summary
	obj.Body = v.Body
	obj.ValidFromUnix = v.ValidFromUnix
	obj.ValidToUnix = v.ValidToUnix
	return obj, true, nil
}

// RecordRuntimeEvent appends a causally linked runtime observation, tool_result, or inter-agent message event.
func (s *Store) RecordRuntimeEvent(ev MemoryEvent) (int64, error) {
	if err := CheckSensitiveContent(ev.PayloadJSON); err != nil {
		return 0, err
	}
	if strings.TrimSpace(ev.EventType) == "" {
		ev.EventType = "observation"
	}
	if strings.TrimSpace(ev.Actor) == "" {
		ev.Actor = "SYSTEM"
	}
	tx, err := s.db.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	id, err := insertEventTx(tx, ev)
	if err != nil {
		return 0, err
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return id, nil
}

// ListRuntimeEvents returns recent causally linked runtime events filtered by channel, run, or event type.
func (s *Store) ListRuntimeEvents(channelID, runID int64, eventType string, limit int) ([]MemoryEvent, error) {
	if limit <= 0 {
		limit = 50
	}
	var where []string
	var args []any
	if channelID > 0 {
		where = append(where, "channel_id = ?")
		args = append(args, channelID)
	}
	if runID > 0 {
		where = append(where, "run_id = ?")
		args = append(args, runID)
	}
	if strings.TrimSpace(eventType) != "" {
		where = append(where, "event_type = ?")
		args = append(args, strings.TrimSpace(eventType))
	}
	clause := ""
	if len(where) > 0 {
		clause = "WHERE " + strings.Join(where, " AND ")
	}
	args = append(args, limit)
	rows, err := s.db.Query(`
		SELECT id, event_type, actor, object_id, channel_id, message_id, run_id, issue_key, commit_sha, caused_by_event_id, payload_json, created_at, created_unix
		FROM memory_events `+clause+`
		ORDER BY id DESC
		LIMIT ?`, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []MemoryEvent
	for rows.Next() {
		var e MemoryEvent
		if err := rows.Scan(&e.ID, &e.EventType, &e.Actor, &e.ObjectID, &e.ChannelID, &e.MessageID, &e.RunID, &e.IssueKey, &e.CommitSHA, &e.CausedByEventID, &e.PayloadJSON, &e.CreatedAt, &e.CreatedUnix); err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

// RecordArtifact materializes a typed canonical artifact object (gate_log, diff, trace) with optional relation.
func (s *Store) RecordArtifact(in MemoryInput, linkToID, relType string) (MemoryEvidence, error) {
	in.ObjType = "artifact"
	if in.Kind == "" {
		in.Kind = "gate_log"
	}
	ev, err := s.RecordMemory(in)
	if err != nil {
		return MemoryEvidence{}, err
	}
	if linkToID != "" {
		if relType == "" {
			relType = "applies_to"
		}
		_ = s.LinkMemories(ev.ID, linkToID, relType)
		return s.GetMemory(ev.ID, false)
	}
	return ev, nil
}

// CompressMemories consolidates multiple overlapping active memories into one canonical memory,
// linking the consolidated entry to all sources via derived_from edges and archiving the sources.
func (s *Store) CompressMemories(sourceIDs []string, in MemoryInput, reason string) (MemoryEvidence, error) {
	if len(sourceIDs) < 2 {
		return MemoryEvidence{}, errors.New("compress requires at least 2 source memory IDs")
	}
	tx, err := s.db.Begin()
	if err != nil {
		return MemoryEvidence{}, err
	}
	defer tx.Rollback()

	sources := make([]MemoryObject, 0, len(sourceIDs))
	seen := map[string]bool{}
	for _, rawID := range sourceIDs {
		obj, err := getMemoryObject(tx, rawID)
		if err != nil {
			return MemoryEvidence{}, err
		}
		if seen[obj.ID] {
			continue
		}
		seen[obj.ID] = true
		if obj.Status != "active" {
			return MemoryEvidence{}, fmt.Errorf("%s is %s (only active memories can be compressed)", obj.ID, obj.Status)
		}
		sources = append(sources, obj)
	}
	if len(sources) < 2 {
		return MemoryEvidence{}, errors.New("compress requires at least 2 distinct active memory IDs")
	}
	if in.Kind == "" {
		in.Kind = sources[0].Kind
	}
	if in.Scope == "" {
		in.Scope = sources[0].Scope
	}
	if in.PathPrefix == "" {
		in.PathPrefix = sources[0].PathPrefix
	}
	if in.Title == "" {
		in.Title = sources[0].Title
	}
	if in.Body == "" {
		var parts []string
		for _, src := range sources {
			parts = append(parts, fmt.Sprintf("[%s] %s", src.ID, src.Body))
		}
		in.Body = strings.Join(parts, "\n\n")
	}
	if err := normalizeMemoryInput(&in); err != nil {
		return MemoryEvidence{}, err
	}

	consolidated, err := recordMemoryTx(tx, in, sources[0].SourceEventID, "compress", strings.TrimSpace(reason))
	if err != nil {
		return MemoryEvidence{}, err
	}
	srcIDList := make([]string, len(sources))
	for i, src := range sources {
		srcIDList[i] = src.ID
	}
	// Persist source_ids into the compress event payload so full event replay restores derived_from edges and source archival.
	var payloadMap map[string]any
	if raw, err := queryEventPayloadTx(tx, consolidated.SourceEventID); err == nil && json.Unmarshal([]byte(raw), &payloadMap) == nil {
		payloadMap["source_ids"] = srcIDList
		if updatedJSON, err := json.Marshal(payloadMap); err == nil {
			_, _ = tx.Exec(`UPDATE memory_events SET payload_json = ? WHERE id = ?`, string(updatedJSON), consolidated.SourceEventID)
		}
	}
	now, unix := Now(), time.Now().Unix()
	for _, src := range sources {
		if _, err := tx.Exec(
			`INSERT OR IGNORE INTO memory_relations (from_id, to_id, rel_type, created_at) VALUES (?, ?, 'derived_from', ?)`,
			consolidated.ID, src.ID, now,
		); err != nil {
			return MemoryEvidence{}, err
		}
		if _, err := tx.Exec(`UPDATE memory_objects SET status = 'archived', updated_at = ?, updated_unix = ?, valid_to_unix = ? WHERE id = ?`, now, unix, unix, src.ID); err != nil {
			return MemoryEvidence{}, err
		}
		_, _ = tx.Exec(`UPDATE memory_versions SET valid_to_unix = ? WHERE object_id = ? AND valid_to_unix = 0`, unix, src.ID)
		src.Status = "archived"
		if err := projectObjectTx(tx, src, consolidated.SourceEventID); err != nil {
			return MemoryEvidence{}, err
		}
	}
	if err := tx.Commit(); err != nil {
		return MemoryEvidence{}, err
	}
	return s.GetMemory(consolidated.ID, false)
}

// DecayMemories archives stale unreinforced non-ruling memories older than staleDays, recording decay lifecycle events.
func (s *Store) DecayMemories(staleDays int, actor string) ([]string, error) {
	if staleDays <= 0 {
		staleDays = 30
	}
	if strings.TrimSpace(actor) == "" {
		actor = "SYSTEM"
	}
	cutoff := time.Now().Unix() - int64(staleDays)*86400
	rows, err := s.db.Query(`
		SELECT id FROM memory_objects
		WHERE status = 'active'
		  AND obj_type = 'memory'
		  AND kind != 'ruling'
		  AND reinforce_count = 0
		  AND updated_unix > 0
		  AND updated_unix < ?`, cutoff)
	if err != nil {
		return nil, err
	}
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, err
		}
		ids = append(ids, id)
	}
	rows.Close()

	var archived []string
	reason := fmt.Sprintf("auto-decayed after %d days without reinforcement", staleDays)
	for _, id := range ids {
		if _, err := s.SetMemoryLifecycle(id, "archive", actor, reason); err != nil {
			return archived, err
		}
		archived = append(archived, id)
	}
	return archived, nil
}

// GrantAccess creates a collaboration sharing contract allowing grantee access to a memory object or scope.
func (s *Store) GrantAccess(in GrantInput) (MemoryGrant, error) {
	in.TargetType = strings.ToLower(strings.TrimSpace(in.TargetType))
	in.TargetID = strings.TrimSpace(in.TargetID)
	in.Grantee = strings.TrimSpace(in.Grantee)
	in.Permission = strings.ToLower(strings.TrimSpace(in.Permission))
	in.GrantedBy = strings.TrimSpace(in.GrantedBy)
	if !slices.Contains(GrantTargetTypes, in.TargetType) {
		return MemoryGrant{}, fmt.Errorf("target_type must be one of: %s", strings.Join(GrantTargetTypes, ", "))
	}
	if in.TargetID == "" || in.Grantee == "" {
		return MemoryGrant{}, errors.New("target_id and grantee are required")
	}
	if in.TargetType == "scope" {
		sc, err := ValidateMemoryScope(in.TargetID)
		if err != nil {
			return MemoryGrant{}, err
		}
		in.TargetID = sc
	}
	if in.Permission == "" {
		in.Permission = "read"
	}
	if !slices.Contains(GrantPermissions, in.Permission) {
		return MemoryGrant{}, fmt.Errorf("permission must be one of: %s", strings.Join(GrantPermissions, ", "))
	}
	if in.GrantedBy == "" {
		in.GrantedBy = "SYSTEM"
	}

	tx, err := s.db.Begin()
	if err != nil {
		return MemoryGrant{}, err
	}
	defer tx.Rollback()

	if in.TargetType == "object" {
		obj, err := getMemoryObject(tx, in.TargetID)
		if err != nil {
			return MemoryGrant{}, err
		}
		in.TargetID = obj.ID
	}

	var seq int64
	if err := tx.QueryRow(`SELECT COALESCE(MAX(seq), 0) + 1 FROM memory_grants`).Scan(&seq); err != nil {
		return MemoryGrant{}, err
	}
	id := fmt.Sprintf("GR-%d", seq)
	now, unix := Now(), time.Now().Unix()
	payload, _ := json.Marshal(map[string]any{
		"grant_id":     id,
		"target_type":  in.TargetType,
		"target_id":    in.TargetID,
		"grantee":      in.Grantee,
		"permission":   in.Permission,
		"reason":       strings.TrimSpace(in.Reason),
		"expires_unix": in.ExpiresUnix,
	})
	eventID, err := insertEventTx(tx, MemoryEvent{
		EventType:   "grant",
		Actor:       in.GrantedBy,
		ObjectID:    in.TargetID,
		PayloadJSON: string(payload),
		CreatedAt:   now,
		CreatedUnix: unix,
	})
	if err != nil {
		return MemoryGrant{}, err
	}
	g := MemoryGrant{
		ID:          id,
		TargetType:  in.TargetType,
		TargetID:    in.TargetID,
		Grantee:     in.Grantee,
		Permission:  in.Permission,
		GrantedBy:   in.GrantedBy,
		Reason:      strings.TrimSpace(in.Reason),
		ExpiresUnix: in.ExpiresUnix,
		EventID:     eventID,
		CreatedAt:   now,
	}
	if _, err := tx.Exec(`
		INSERT INTO memory_grants (id, seq, target_type, target_id, grantee, permission, granted_by, reason, expires_unix, revoked, event_id, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
		g.ID, seq, g.TargetType, g.TargetID, g.Grantee, g.Permission, g.GrantedBy, g.Reason, g.ExpiresUnix, g.EventID, g.CreatedAt,
	); err != nil {
		return MemoryGrant{}, err
	}
	if err := tx.Commit(); err != nil {
		return MemoryGrant{}, err
	}
	return g, nil
}

// RevokeGrant revokes an active sharing contract and logs a revoke event.
func (s *Store) RevokeGrant(grantID, actor, reason string) error {
	if strings.TrimSpace(actor) == "" {
		actor = "SYSTEM"
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var id, targetID string
	err = tx.QueryRow(`SELECT id, target_id FROM memory_grants WHERE id = ? COLLATE NOCASE`, strings.TrimSpace(grantID)).Scan(&id, &targetID)
	if errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("no grant with ID %s", grantID)
	}
	if err != nil {
		return err
	}
	if _, err := tx.Exec(`UPDATE memory_grants SET revoked = 1 WHERE id = ?`, id); err != nil {
		return err
	}
	payload, _ := json.Marshal(map[string]string{"grant_id": id, "reason": strings.TrimSpace(reason)})
	if _, err := insertEventTx(tx, MemoryEvent{
		EventType:   "revoke",
		Actor:       actor,
		ObjectID:    targetID,
		PayloadJSON: string(payload),
	}); err != nil {
		return err
	}
	return tx.Commit()
}

// ListGrants lists sharing grants, optionally filtered by target_id.
func (s *Store) ListGrants(targetID string) ([]MemoryGrant, error) {
	var rows *sql.Rows
	var err error
	if strings.TrimSpace(targetID) != "" {
		rows, err = s.db.Query(`
			SELECT id, target_type, target_id, grantee, permission, granted_by, reason, expires_unix, revoked, event_id, created_at
			FROM memory_grants WHERE target_id = ? COLLATE NOCASE ORDER BY seq DESC`, strings.TrimSpace(targetID))
	} else {
		rows, err = s.db.Query(`
			SELECT id, target_type, target_id, grantee, permission, granted_by, reason, expires_unix, revoked, event_id, created_at
			FROM memory_grants ORDER BY seq DESC`)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []MemoryGrant
	for rows.Next() {
		var g MemoryGrant
		var rev int
		if err := rows.Scan(&g.ID, &g.TargetType, &g.TargetID, &g.Grantee, &g.Permission, &g.GrantedBy, &g.Reason, &g.ExpiresUnix, &rev, &g.EventID, &g.CreatedAt); err != nil {
			return nil, err
		}
		g.Revoked = rev != 0
		out = append(out, g)
	}
	return out, rows.Err()
}

// EvaluateAccess checks collaboration policy (ownership, visibility, and active grants) for an actor.
func (s *Store) EvaluateAccess(obj MemoryObject, actor, permission string, nowUnix int64) (PolicyDecision, error) {
	if permission == "" {
		permission = "read"
	}
	vis := obj.Visibility
	if vis == "" {
		vis = "shared"
	}
	dec := PolicyDecision{
		Actor:      actor,
		Permission: permission,
		Scope:      obj.Scope,
		Visibility: vis,
	}
	actorNorm := strings.TrimSpace(actor)
	if actorNorm == "" || strings.EqualFold(actorNorm, "SYSTEM") {
		dec.Allowed = true
		dec.Reason = "sponsor-override"
		return dec, nil
	}
	owner := obj.Owner
	if owner == "" {
		owner = obj.CreatedBy
	}
	if strings.EqualFold(owner, actorNorm) {
		dec.Allowed = true
		dec.Reason = "owner"
		return dec, nil
	}
	if vis == "shared" && permission == "read" {
		dec.Allowed = true
		dec.Reason = "shared-scope"
		return dec, nil
	}
	// Check active sharing grants on this object or its scope.
	if nowUnix <= 0 {
		nowUnix = time.Now().Unix()
	}
	agentRef := "agent:" + strings.ToLower(strings.TrimPrefix(actorNorm, "@"))
	var grantID string
	err := s.db.QueryRow(`
		SELECT id FROM memory_grants
		WHERE revoked = 0
		  AND (expires_unix = 0 OR expires_unix > ?)
		  AND permission = ?
		  AND (LOWER(grantee) = LOWER(?) OR LOWER(grantee) = ? OR grantee = '*')
		  AND ((target_type = 'object' AND target_id = ? COLLATE NOCASE)
		    OR (target_type = 'scope' AND target_id = ? COLLATE NOCASE))
		ORDER BY seq DESC
		LIMIT 1`,
		nowUnix, permission, actorNorm, agentRef, obj.ID, obj.Scope,
	).Scan(&grantID)
	if err == nil && grantID != "" {
		dec.Allowed = true
		dec.GrantID = grantID
		dec.Reason = "grant:" + grantID
		return dec, nil
	}
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return dec, err
	}
	dec.Allowed = false
	dec.Reason = "denied:" + vis
	return dec, nil
}

// hybridCandidate represents one object surfaced by FTS5 and/or local semantic vector similarity.
type hybridCandidate struct {
	id          string
	lexicalRank int
	vectorScore float64
	rrfScore    float64
	plane       string
}

func (s *Store) hybridRetrieve(queryText string, limit int) ([]hybridCandidate, error) {
	if limit <= 0 {
		limit = 20
	}
	pool := max(limit*4, 40)
	byID := map[string]*hybridCandidate{}

	// 1. Lexical FTS5 candidates.
	if fts := buildFTSQuery(queryText); fts != "" {
		rows, err := s.db.Query(`
			SELECT object_id
			FROM memory_fts
			WHERE memory_fts MATCH ?
			ORDER BY bm25(memory_fts)
			LIMIT ?`, fts, pool)
		if err == nil {
			rank := 0
			for rows.Next() {
				var id string
				if err := rows.Scan(&id); err != nil {
					break
				}
				rank++
				byID[id] = &hybridCandidate{
					id:          id,
					lexicalRank: rank,
					rrfScore:    1.0 / float64(40+rank),
					plane:       "fts",
				}
			}
			rows.Close()
		}
	}

	// 2. Derived Snowball TF-IDF / Truncated SVD (LSA) vector candidates.
	model, _ := s.loadCachedVectorModel()
	if qVec, ok := model.TransformText(queryText); ok {
		vrows, err := s.db.Query(`SELECT object_id, vector_blob FROM memory_vectors WHERE model = ? AND dims = ?`, model.Model, model.Dims)
		if err == nil {
			type vhit struct {
				id    string
				score float64
			}
			var vhits []vhit
			for vrows.Next() {
				var id string
				var blob []byte
				if err := vrows.Scan(&id, &blob); err != nil {
					break
				}
				sim := CosineSimilarity(qVec, DecodeVector(blob))
				if sim >= VectorMinCosine {
					vhits = append(vhits, vhit{id: id, score: sim})
				}
			}
			vrows.Close()
			sort.Slice(vhits, func(i, j int) bool { return vhits[i].score > vhits[j].score })
			if len(vhits) > pool {
				vhits = vhits[:pool]
			}
			for idx, h := range vhits {
				rank := idx + 1
				if existing, ok := byID[h.id]; ok {
					existing.vectorScore = h.score
					existing.rrfScore += 1.0/float64(40+rank) + h.score*0.02
					existing.plane = "fts+vector"
				} else {
					byID[h.id] = &hybridCandidate{
						id:          h.id,
						vectorScore: h.score,
						rrfScore:    1.0/float64(40+rank) + h.score*0.02,
						plane:       "vector",
					}
				}
			}
		}
	}

	out := make([]hybridCandidate, 0, len(byID))
	for _, c := range byID {
		out = append(out, *c)
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].rrfScore != out[j].rrfScore {
			return out[i].rrfScore > out[j].rrfScore
		}
		return out[i].id < out[j].id
	})
	return out, nil
}

// QueryMemories runs dual-plane hybrid retrieval (FTS5 + local semantic vector), hydrates canonical objects
// (optionally at AsOfUnix), evaluates collaboration access policy, and attaches provenance + traces.
func (s *Store) QueryMemories(q MemoryQuery) ([]MemoryEvidence, error) {
	limit := q.Limit
	if limit <= 0 {
		limit = 20
	}
	lag, _ := s.ProjectionLag()
	maxLag := max(lag.FTSLag, lag.VectorLag)
	nowUnix := time.Now().Unix()

	matchesFilters := func(o MemoryObject) bool {
		if q.AsOfUnix == 0 {
			if q.Status != "" && o.Status != q.Status {
				return false
			}
			if q.Status == "" && !q.IncludeHistory && o.Status != "active" {
				return false
			}
		}
		if q.ObjType != "" && o.ObjType != q.ObjType {
			return false
		}
		if len(q.Scopes) > 0 && !slices.Contains(q.Scopes, o.Scope) {
			return false
		}
		if len(q.Kinds) > 0 && !slices.Contains(q.Kinds, o.Kind) {
			return false
		}
		if p := strings.TrimPrefix(strings.TrimSpace(q.PathPrefix), "./"); p != "" {
			if o.PathPrefix != "" && !strings.HasPrefix(p, o.PathPrefix) && !strings.HasPrefix(o.PathPrefix, p) {
				return false
			}
		}
		return true
	}

	// Free-text active query uses dual-plane hybrid retrieval (FTS5 + local vector) then canonical hydration.
	if text := strings.TrimSpace(q.Query); text != "" && q.AsOfUnix == 0 && !q.IncludeHistory && (q.Status == "" || q.Status == "active") {
		cands, err := s.hybridRetrieve(text, limit)
		if err != nil {
			return nil, err
		}
		out := make([]MemoryEvidence, 0, min(len(cands), limit))
		for _, cand := range cands {
			obj, err := getMemoryObject(s.db, cand.id)
			if err != nil {
				continue
			}
			if !matchesFilters(obj) {
				continue
			}
			pol, err := s.EvaluateAccess(obj, q.Actor, "read", nowUnix)
			if err != nil || !pol.Allowed {
				continue
			}
			ev, err := s.hydrateMemory(obj, false)
			if err != nil {
				return nil, err
			}
			ev.Policy = &pol
			ev.Trace = &RetrievalTrace{
				Plane:           cand.plane,
				LexicalRank:     cand.lexicalRank,
				VectorScore:     cand.vectorScore,
				ProjectionLag:   maxLag,
				HydratedVersion: ev.Version,
			}
			out = append(out, ev)
			if len(out) >= limit {
				break
			}
		}
		return out, nil
	}

	// Canonical scan path (no query, historical query, or temporal AsOfUnix point-in-time query).
	rows, err := s.db.Query(`
		SELECT id, obj_type, kind, scope, path_prefix, title, summary, body,
		       status, version, reinforce_count, created_by, COALESCE(NULLIF(owner, ''), created_by),
		       COALESCE(NULLIF(visibility, ''), 'shared'), source_event_id,
		       created_at, updated_at, last_used_at, updated_unix, valid_from_unix, valid_to_unix
		FROM memory_objects
		ORDER BY reinforce_count DESC, seq DESC`)
	if err != nil {
		return nil, fmt.Errorf("query memories: %w", err)
	}
	var all []MemoryObject
	for rows.Next() {
		var o MemoryObject
		if err := rows.Scan(
			&o.ID, &o.ObjType, &o.Kind, &o.Scope, &o.PathPrefix, &o.Title, &o.Summary, &o.Body,
			&o.Status, &o.Version, &o.ReinforceCount, &o.CreatedBy, &o.Owner,
			&o.Visibility, &o.SourceEventID,
			&o.CreatedAt, &o.UpdatedAt, &o.LastUsedAt, &o.UpdatedUnix, &o.ValidFromUnix, &o.ValidToUnix,
		); err != nil {
			rows.Close()
			return nil, err
		}
		all = append(all, o)
	}
	rows.Close()

	needle := strings.ToLower(strings.TrimSpace(q.Query))
	model, _ := s.loadCachedVectorModel()
	var qVec []float32
	if needle != "" && model != nil {
		qVec, _ = model.TransformText(q.Query)
	}
	out := make([]MemoryEvidence, 0, min(len(all), limit))
	for _, o := range all {
		if q.AsOfUnix > 0 {
			var ok bool
			o, ok, err = s.hydrateVersionAt(o, q.AsOfUnix)
			if err != nil || !ok {
				continue
			}
		}
		if !matchesFilters(o) {
			continue
		}
		var vecScore float64
		plane := "canonical"
		if needle != "" {
			lexMatch := strings.Contains(strings.ToLower(o.Title+" "+o.Summary+" "+o.Body+" "+o.PathPrefix), needle)
			if len(qVec) > 0 {
				if dVec, ok := model.TransformText(BuildVectorDocument(o)); ok {
					vecScore = CosineSimilarity(qVec, dVec)
				}
			}
			if !lexMatch && vecScore < VectorMinCosine {
				continue
			}
			if lexMatch && vecScore >= VectorMinCosine {
				plane = "fts+vector"
			} else if vecScore >= VectorMinCosine {
				plane = "vector"
			}
		}
		pol, err := s.EvaluateAccess(o, q.Actor, "read", nowUnix)
		if err != nil || !pol.Allowed {
			continue
		}
		ev, err := s.hydrateMemory(o, false)
		if err != nil {
			return nil, err
		}
		ev.Policy = &pol
		ev.Trace = &RetrievalTrace{
			Plane:           plane,
			VectorScore:     vecScore,
			ProjectionLag:   maxLag,
			AsOfUnix:        q.AsOfUnix,
			HydratedVersion: ev.Version,
		}
		out = append(out, ev)
		if len(out) >= limit {
			break
		}
	}
	return out, nil
}

// RebuildMemoryIndex drops and rebuilds BOTH derived search projections (FTS5 + memory_vectors)
// from canonical memory_objects and advances projection_watermarks.
func (s *Store) RebuildMemoryIndex() (int, error) {
	latest, err := s.LatestMemoryEventID()
	if err != nil {
		return 0, err
	}
	tx, err := s.db.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	if _, err := tx.Exec(`DELETE FROM memory_fts`); err != nil {
		return 0, fmt.Errorf("clear memory_fts: %w", err)
	}
	if _, err := tx.Exec(`DELETE FROM memory_vectors`); err != nil {
		return 0, fmt.Errorf("clear memory_vectors: %w", err)
	}
	rows, err := tx.Query(`
		SELECT id, obj_type, kind, scope, path_prefix, title, summary, body,
		       status, version, reinforce_count, created_by, COALESCE(NULLIF(owner, ''), created_by),
		       COALESCE(NULLIF(visibility, ''), 'shared'), source_event_id,
		       created_at, updated_at, last_used_at, updated_unix, valid_from_unix, valid_to_unix
		FROM memory_objects
		WHERE status = 'active'`)
	if err != nil {
		return 0, err
	}
	var active []MemoryObject
	for rows.Next() {
		var o MemoryObject
		if err := rows.Scan(
			&o.ID, &o.ObjType, &o.Kind, &o.Scope, &o.PathPrefix, &o.Title, &o.Summary, &o.Body,
			&o.Status, &o.Version, &o.ReinforceCount, &o.CreatedBy, &o.Owner,
			&o.Visibility, &o.SourceEventID,
			&o.CreatedAt, &o.UpdatedAt, &o.LastUsedAt, &o.UpdatedUnix, &o.ValidFromUnix, &o.ValidToUnix,
		); err != nil {
			rows.Close()
			return 0, err
		}
		active = append(active, o)
	}
	rows.Close()

	for _, o := range active {
		if err := upsertFTSTx(tx, o); err != nil {
			return 0, err
		}
	}
	if err := refitVectorsTx(tx, latest); err != nil {
		return 0, err
	}
	if err := updateWatermarkTx(tx, "fts", latest); err != nil {
		return 0, err
	}
	if err := updateWatermarkTx(tx, "vector", latest); err != nil {
		return 0, err
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return len(active), nil
}

// RebuildCanonicalFromEvents performs true Plasmod reconciliation: drops canonical state tables and derived
// indexes, then replays the append-only memory_events log in causal order to reconstruct all objects,
// versions, relations, grants, work states, FTS5, and vector projections.
func (s *Store) RebuildCanonicalFromEvents() (replayedEvents int, activeObjects int, err error) {
	tx, err := s.db.Begin()
	if err != nil {
		return 0, 0, err
	}
	defer tx.Rollback()

	for _, stmt := range []string{
		`DELETE FROM memory_fts`,
		`DELETE FROM memory_vectors`,
		`DELETE FROM memory_vector_models`,
		`DELETE FROM memory_relations`,
		`DELETE FROM memory_versions`,
		`DELETE FROM memory_grants`,
		`DELETE FROM work_states`,
		`DELETE FROM memory_objects`,
		`DELETE FROM projection_watermarks`,
	} {
		if _, err := tx.Exec(stmt); err != nil {
			return 0, 0, fmt.Errorf("clear for replay: %w", err)
		}
	}

	rows, err := tx.Query(`
		SELECT id, event_type, actor, object_id, channel_id, message_id, run_id, issue_key, commit_sha, caused_by_event_id, payload_json, created_at, created_unix
		FROM memory_events
		ORDER BY id ASC`)
	if err != nil {
		return 0, 0, err
	}
	var events []MemoryEvent
	for rows.Next() {
		var e MemoryEvent
		if err := rows.Scan(&e.ID, &e.EventType, &e.Actor, &e.ObjectID, &e.ChannelID, &e.MessageID, &e.RunID, &e.IssueKey, &e.CommitSHA, &e.CausedByEventID, &e.PayloadJSON, &e.CreatedAt, &e.CreatedUnix); err != nil {
			rows.Close()
			return 0, 0, err
		}
		events = append(events, e)
	}
	rows.Close()

	// Skip objects that were hard-purged.
	purged := map[string]bool{}
	for _, ev := range events {
		if ev.EventType == "purge" && ev.ObjectID != "" {
			purged[strings.ToUpper(ev.ObjectID)] = true
		}
	}

	var seq int64
	var grantSeq int64
	eventToObj := map[int64]string{}
	var latestID int64

	for _, ev := range events {
		latestID = ev.ID
		if ev.ObjectID != "" && purged[strings.ToUpper(ev.ObjectID)] {
			continue
		}
		replayedEvents++
		switch ev.EventType {
		case "record", "supersede", "compress":
			var p struct {
				ObjType    string   `json:"obj_type"`
				Kind       string   `json:"kind"`
				Scope      string   `json:"scope"`
				PathPrefix string   `json:"path_prefix"`
				Title      string   `json:"title"`
				Summary    string   `json:"summary"`
				Body       string   `json:"body"`
				Owner      string   `json:"owner"`
				Visibility string   `json:"visibility"`
				Reason     string   `json:"reason"`
				SourceIDs  []string `json:"source_ids"`
			}
			_ = json.Unmarshal([]byte(ev.PayloadJSON), &p)
			if p.ObjType == "" {
				p.ObjType = "memory"
			}
			if p.Owner == "" {
				p.Owner = ev.Actor
			}
			if p.Visibility == "" {
				p.Visibility = "shared"
			}
			seq++
			objID := ev.ObjectID
			if objID == "" {
				objID = fmt.Sprintf("MEM-%d", seq)
			}
			if _, err := tx.Exec(`
				INSERT INTO memory_objects
					(id, seq, obj_type, kind, scope, path_prefix, title, summary, body, status, version, reinforce_count, created_by, owner, visibility, source_event_id, created_at, updated_at, last_used_at, updated_unix, valid_from_unix, valid_to_unix)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
				objID, seq, p.ObjType, p.Kind, p.Scope, p.PathPrefix, p.Title, p.Summary, p.Body,
				ev.Actor, p.Owner, p.Visibility, ev.ID, ev.CreatedAt, ev.CreatedAt, ev.CreatedAt, ev.CreatedUnix, ev.CreatedUnix,
			); err != nil {
				return 0, 0, err
			}
			if _, err := tx.Exec(`
				INSERT INTO memory_versions (object_id, version, title, summary, body, actor, reason, event_id, created_at, valid_from_unix, valid_to_unix)
				VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
				objID, p.Title, p.Summary, p.Body, ev.Actor, p.Reason, ev.ID, ev.CreatedAt, ev.CreatedUnix,
			); err != nil {
				return 0, 0, err
			}
			eventToObj[ev.ID] = objID
			if ev.EventType == "supersede" && ev.CausedByEventID > 0 {
				if oldID, ok := eventToObj[ev.CausedByEventID]; ok {
					_, _ = tx.Exec(`UPDATE memory_objects SET status = 'superseded', updated_at = ?, updated_unix = ?, valid_to_unix = ? WHERE id = ?`, ev.CreatedAt, ev.CreatedUnix, ev.CreatedUnix, oldID)
					_, _ = tx.Exec(`UPDATE memory_versions SET valid_to_unix = ? WHERE object_id = ? AND valid_to_unix = 0`, ev.CreatedUnix, oldID)
					_, _ = tx.Exec(`INSERT OR IGNORE INTO memory_relations (from_id, to_id, rel_type, created_at) VALUES (?, ?, 'supersedes', ?)`, objID, oldID, ev.CreatedAt)
				}
			}
			if ev.EventType == "compress" && len(p.SourceIDs) > 0 {
				for _, srcID := range p.SourceIDs {
					if purged[strings.ToUpper(srcID)] {
						continue
					}
					_, _ = tx.Exec(`UPDATE memory_objects SET status = 'archived', updated_at = ?, updated_unix = ?, valid_to_unix = ? WHERE id = ?`, ev.CreatedAt, ev.CreatedUnix, ev.CreatedUnix, srcID)
					_, _ = tx.Exec(`UPDATE memory_versions SET valid_to_unix = ? WHERE object_id = ? AND valid_to_unix = 0`, ev.CreatedUnix, srcID)
					_, _ = tx.Exec(`INSERT OR IGNORE INTO memory_relations (from_id, to_id, rel_type, created_at) VALUES (?, ?, 'derived_from', ?)`, objID, srcID, ev.CreatedAt)
				}
			}

		case "update_version":
			var p struct {
				Version    int    `json:"version"`
				Kind       string `json:"kind"`
				Scope      string `json:"scope"`
				PathPrefix string `json:"path_prefix"`
				Title      string `json:"title"`
				Summary    string `json:"summary"`
				Body       string `json:"body"`
				Visibility string `json:"visibility"`
				Reason     string `json:"reason"`
			}
			_ = json.Unmarshal([]byte(ev.PayloadJSON), &p)
			if p.Version <= 0 {
				p.Version = 2
			}
			_, _ = tx.Exec(`UPDATE memory_versions SET valid_to_unix = ? WHERE object_id = ? AND valid_to_unix = 0`, ev.CreatedUnix, ev.ObjectID)
			_, _ = tx.Exec(`
				INSERT OR REPLACE INTO memory_versions (object_id, version, title, summary, body, actor, reason, event_id, created_at, valid_from_unix, valid_to_unix)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
				ev.ObjectID, p.Version, p.Title, p.Summary, p.Body, ev.Actor, p.Reason, ev.ID, ev.CreatedAt, ev.CreatedUnix,
			)
			_, _ = tx.Exec(`
				UPDATE memory_objects
				SET kind = ?, scope = ?, path_prefix = ?, title = ?, summary = ?, body = ?, visibility = COALESCE(NULLIF(?, ''), visibility), version = ?, updated_at = ?, updated_unix = ?
				WHERE id = ?`,
				p.Kind, p.Scope, p.PathPrefix, p.Title, p.Summary, p.Body, p.Visibility, p.Version, ev.CreatedAt, ev.CreatedUnix, ev.ObjectID,
			)

		case "lifecycle":
			var p struct {
				Action string `json:"action"`
			}
			_ = json.Unmarshal([]byte(ev.PayloadJSON), &p)
			switch p.Action {
			case "reinforce":
				_, _ = tx.Exec(`UPDATE memory_objects SET reinforce_count = reinforce_count + 1, last_used_at = ?, updated_at = ?, updated_unix = ? WHERE id = ?`, ev.CreatedAt, ev.CreatedAt, ev.CreatedUnix, ev.ObjectID)
			case "archive":
				_, _ = tx.Exec(`UPDATE memory_objects SET status = 'archived', updated_at = ?, updated_unix = ?, valid_to_unix = ? WHERE id = ?`, ev.CreatedAt, ev.CreatedUnix, ev.CreatedUnix, ev.ObjectID)
			case "quarantine":
				_, _ = tx.Exec(`UPDATE memory_objects SET status = 'quarantined', updated_at = ?, updated_unix = ?, valid_to_unix = ? WHERE id = ?`, ev.CreatedAt, ev.CreatedUnix, ev.CreatedUnix, ev.ObjectID)
			case "activate":
				_, _ = tx.Exec(`UPDATE memory_objects SET status = 'active', updated_at = ?, updated_unix = ?, valid_to_unix = 0 WHERE id = ?`, ev.CreatedAt, ev.CreatedUnix, ev.ObjectID)
			}

		case "grant":
			var p struct {
				GrantID     string `json:"grant_id"`
				TargetType  string `json:"target_type"`
				TargetID    string `json:"target_id"`
				Grantee     string `json:"grantee"`
				Permission  string `json:"permission"`
				Reason      string `json:"reason"`
				ExpiresUnix int64  `json:"expires_unix"`
			}
			_ = json.Unmarshal([]byte(ev.PayloadJSON), &p)
			grantSeq++
			gid := p.GrantID
			if gid == "" {
				gid = fmt.Sprintf("GR-%d", grantSeq)
			}
			_, _ = tx.Exec(`
				INSERT OR REPLACE INTO memory_grants (id, seq, target_type, target_id, grantee, permission, granted_by, reason, expires_unix, revoked, event_id, created_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
				gid, grantSeq, p.TargetType, p.TargetID, p.Grantee, p.Permission, ev.Actor, p.Reason, p.ExpiresUnix, ev.ID, ev.CreatedAt,
			)

		case "revoke":
			var p struct {
				GrantID string `json:"grant_id"`
			}
			_ = json.Unmarshal([]byte(ev.PayloadJSON), &p)
			_, _ = tx.Exec(`UPDATE memory_grants SET revoked = 1 WHERE id = ?`, p.GrantID)

		case "state_update", "gate", "handoff", "issue_move", "issue_branch":
			var ws WorkState
			if json.Unmarshal([]byte(ev.PayloadJSON), &ws) == nil && ws.ChannelID > 0 {
				fJSON, _ := json.Marshal(ws.OpenFindings)
				dJSON, _ := json.Marshal(ws.DecisionsMade)
				_, _ = tx.Exec(`
					INSERT INTO work_states (channel_id, issue_key, branch, stage, goal, open_findings, decisions_made, last_gate_summary, last_handoff_by, last_event_id, updated_at)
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
					ws.ChannelID, ws.IssueKey, ws.Branch, ws.Stage, ws.Goal, string(fJSON), string(dJSON),
					ws.LastGateSummary, ws.LastHandoffBy, ev.ID, ev.CreatedAt,
				)
			}
		}
	}

	if err := tx.Commit(); err != nil {
		return 0, 0, err
	}
	activeObjects, err = s.RebuildMemoryIndex()
	if err != nil {
		return replayedEvents, 0, err
	}
	_ = latestID
	return replayedEvents, activeObjects, nil
}

func queryEventPayloadTx(tx *sql.Tx, eventID int64) (string, error) {
	var raw string
	err := tx.QueryRow(`SELECT payload_json FROM memory_events WHERE id = ?`, eventID).Scan(&raw)
	return raw, err
}
