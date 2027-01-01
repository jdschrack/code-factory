package store

import (
	"database/sql"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

var (
	ErrInvalidChannel = errors.New("channel name must not be empty")
)

// Channel represents a Slack-style conversation channel persisted in SQLite.
type Channel struct {
	ID           int64  `json:"id"`
	Name         string `json:"name"`
	Branch       string `json:"branch"`
	CreatedAt    string `json:"created_at"`
	MessageCount int    `json:"message_count"`
}

// Message represents a single persisted chat entry.
type Message struct {
	ID        int64  `json:"id"`
	ChannelID int64  `json:"channel_id"`
	Sender    string `json:"sender"`
	Body      string `json:"body"`
	Hop       int    `json:"hop"`
	RunID     int64  `json:"run_id"`
	CreatedAt string `json:"created_at"`
}

// Session tracks an agent's resumable CLI session and unread watermarks per channel.
type Session struct {
	ChannelID             int64
	Agent                 string
	SessionID             string
	LastSeenMsgID         int64
	LastSeenMemoryEventID int64
	UpdatedAt             string
	UpdatedUnix           int64
}

// Run records an async agent invocation lifecycle in SQLite.
type Run struct {
	ID                int64  `json:"id"`
	ChannelID         int64  `json:"channel_id"`
	ChannelName       string `json:"channel_name"`
	Agent             string `json:"agent"`
	TriggerMsgID      int64  `json:"trigger_msg_id"`
	Hop               int    `json:"hop"`
	Status            string `json:"status"`
	Summary           string `json:"summary"`
	Error             string `json:"error"`
	StartedAt         string `json:"started_at"`
	FinishedAt        string `json:"finished_at"`
	InputTokens       int64  `json:"input_tokens"` // includes CachedTokens
	CachedTokens      int64  `json:"cached_tokens"`
	OutputTokens      int64  `json:"output_tokens"`
	InjectedMemoryIDs string `json:"injected_memory_ids"`
	SessionReset      bool   `json:"session_reset"`
}

// Store wraps the SQLite WAL database backing channels, messages, sessions, and runs.
type Store struct {
	db       *sql.DB
	vecMu    sync.RWMutex
	vecModel *VectorModel
}

func Now() string {
	return time.Now().Format("2006-01-02 15:04:05 MST")
}

// NormalizeChannelName normalizes user-supplied channel names (e.g. "#Feat Auth" -> "feat-auth").
func NormalizeChannelName(raw string) (string, error) {
	s := strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(raw), "#"))
	s = strings.ToLower(s)
	s = strings.ReplaceAll(s, " ", "-")
	s = strings.ReplaceAll(s, "/", "-")
	if s == "" {
		return "", ErrInvalidChannel
	}
	return s, nil
}

// Open opens (or initializes) the SQLite WAL database at dbPath and seeds #general.
func Open(dbPath string) (*Store, error) {
	if err := os.MkdirAll(filepath.Dir(dbPath), 0o755); err != nil {
		return nil, fmt.Errorf("create db dir: %w", err)
	}

	dsn := fmt.Sprintf("file:%s?_journal_mode=WAL&_busy_timeout=5000&_foreign_keys=ON&_synchronous=NORMAL&_txlock=immediate", dbPath)
	db, err := sql.Open("sqlite3", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	// Serializing connections inside this process avoids in-process SQLITE_BUSY while WAL + busy_timeout coordinate external processes.
	db.SetMaxOpenConns(1)

	if err := db.Ping(); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("ping sqlite: %w", err)
	}

	s := &Store{db: db}
	if err := s.migrate(); err != nil {
		_ = db.Close()
		return nil, err
	}
	return s, nil
}

func (s *Store) Close() error {
	return s.db.Close()
}

func (s *Store) migrate() error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	stmts := []string{
		`CREATE TABLE IF NOT EXISTS channels (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL UNIQUE,
			branch TEXT NOT NULL DEFAULT '',
			created_at TEXT NOT NULL,
			archived INTEGER NOT NULL DEFAULT 0
		);`,
		`CREATE TABLE IF NOT EXISTS messages (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
			sender TEXT NOT NULL,
			body TEXT NOT NULL,
			hop INTEGER NOT NULL DEFAULT 0,
			run_id INTEGER NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL
		);`,
		`CREATE INDEX IF NOT EXISTS idx_messages_channel_id ON messages(channel_id, id);`,
		`CREATE TABLE IF NOT EXISTS agent_sessions (
			channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
			agent TEXT NOT NULL,
			session_id TEXT NOT NULL DEFAULT '',
			last_seen_msg_id INTEGER NOT NULL DEFAULT 0,
			last_seen_memory_event_id INTEGER NOT NULL DEFAULT 0,
			updated_at TEXT NOT NULL,
			updated_unix INTEGER NOT NULL DEFAULT 0,
			PRIMARY KEY (channel_id, agent)
		);`,
		`CREATE TABLE IF NOT EXISTS agent_runs (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
			agent TEXT NOT NULL,
			trigger_msg_id INTEGER NOT NULL DEFAULT 0,
			hop INTEGER NOT NULL DEFAULT 0,
			status TEXT NOT NULL,
			summary TEXT NOT NULL DEFAULT '',
			error TEXT NOT NULL DEFAULT '',
			started_at TEXT NOT NULL,
			finished_at TEXT NOT NULL DEFAULT '',
			input_tokens INTEGER NOT NULL DEFAULT 0,
			cached_tokens INTEGER NOT NULL DEFAULT 0,
			output_tokens INTEGER NOT NULL DEFAULT 0,
			injected_memory_ids TEXT NOT NULL DEFAULT '',
			session_reset INTEGER NOT NULL DEFAULT 0
		);`,
		`CREATE INDEX IF NOT EXISTS idx_agent_runs_started ON agent_runs(id DESC);`,
		`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
		`CREATE TABLE IF NOT EXISTS issues (
			id INTEGER PRIMARY KEY,
			key TEXT NOT NULL UNIQUE COLLATE NOCASE,
			type TEXT NOT NULL,
			title TEXT NOT NULL,
			description TEXT NOT NULL DEFAULT '',
			status TEXT NOT NULL,
			priority TEXT NOT NULL DEFAULT 'medium',
			parent TEXT NOT NULL DEFAULT '',
			branch TEXT NOT NULL DEFAULT '',
			rank REAL NOT NULL,
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL
		);`,
		`CREATE TABLE IF NOT EXISTS issue_comments (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			issue_key TEXT NOT NULL REFERENCES issues(key) ON DELETE CASCADE,
			who TEXT NOT NULL,
			text TEXT NOT NULL,
			at INTEGER NOT NULL
		);`,
		`CREATE INDEX IF NOT EXISTS idx_issue_comments_key ON issue_comments(issue_key, id);`,
		`CREATE TABLE IF NOT EXISTS issue_links (
			from_key TEXT NOT NULL REFERENCES issues(key) ON DELETE CASCADE,
			to_key TEXT NOT NULL REFERENCES issues(key) ON DELETE CASCADE,
			type TEXT NOT NULL,
			PRIMARY KEY (from_key, to_key, type)
		);`,
		`CREATE TABLE IF NOT EXISTS memory_events (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			event_type TEXT NOT NULL,
			actor TEXT NOT NULL,
			object_id TEXT NOT NULL DEFAULT '',
			channel_id INTEGER NOT NULL DEFAULT 0,
			message_id INTEGER NOT NULL DEFAULT 0,
			run_id INTEGER NOT NULL DEFAULT 0,
			issue_key TEXT NOT NULL DEFAULT '',
			commit_sha TEXT NOT NULL DEFAULT '',
			caused_by_event_id INTEGER NOT NULL DEFAULT 0,
			payload_json TEXT NOT NULL DEFAULT '{}',
			created_at TEXT NOT NULL,
			created_unix INTEGER NOT NULL DEFAULT 0
		);`,
		`CREATE INDEX IF NOT EXISTS idx_memory_events_object ON memory_events(object_id, id);`,
		`CREATE TABLE IF NOT EXISTS memory_objects (
			id TEXT PRIMARY KEY COLLATE NOCASE,
			seq INTEGER NOT NULL UNIQUE,
			obj_type TEXT NOT NULL,
			kind TEXT NOT NULL,
			scope TEXT NOT NULL,
			path_prefix TEXT NOT NULL DEFAULT '',
			title TEXT NOT NULL,
			summary TEXT NOT NULL,
			body TEXT NOT NULL,
			status TEXT NOT NULL DEFAULT 'active',
			version INTEGER NOT NULL DEFAULT 1,
			reinforce_count INTEGER NOT NULL DEFAULT 0,
			created_by TEXT NOT NULL,
			owner TEXT NOT NULL DEFAULT '',
			visibility TEXT NOT NULL DEFAULT 'shared',
			source_event_id INTEGER NOT NULL REFERENCES memory_events(id),
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL,
			last_used_at TEXT NOT NULL,
			updated_unix INTEGER NOT NULL DEFAULT 0,
			valid_from_unix INTEGER NOT NULL DEFAULT 0,
			valid_to_unix INTEGER NOT NULL DEFAULT 0
		);`,
		`CREATE INDEX IF NOT EXISTS idx_memory_objects_scope_status ON memory_objects(status, scope);`,
		`CREATE TABLE IF NOT EXISTS memory_versions (
			object_id TEXT NOT NULL REFERENCES memory_objects(id) ON DELETE CASCADE,
			version INTEGER NOT NULL,
			title TEXT NOT NULL,
			summary TEXT NOT NULL,
			body TEXT NOT NULL,
			actor TEXT NOT NULL,
			reason TEXT NOT NULL DEFAULT '',
			event_id INTEGER NOT NULL REFERENCES memory_events(id),
			created_at TEXT NOT NULL,
			valid_from_unix INTEGER NOT NULL DEFAULT 0,
			valid_to_unix INTEGER NOT NULL DEFAULT 0,
			PRIMARY KEY (object_id, version)
		);`,
		`CREATE TABLE IF NOT EXISTS memory_relations (
			from_id TEXT NOT NULL REFERENCES memory_objects(id) ON DELETE CASCADE,
			to_id TEXT NOT NULL REFERENCES memory_objects(id) ON DELETE CASCADE,
			rel_type TEXT NOT NULL,
			created_at TEXT NOT NULL,
			PRIMARY KEY (from_id, to_id, rel_type)
		);`,
		`CREATE TABLE IF NOT EXISTS memory_grants (
			id TEXT PRIMARY KEY COLLATE NOCASE,
			seq INTEGER NOT NULL UNIQUE,
			target_type TEXT NOT NULL,
			target_id TEXT NOT NULL,
			grantee TEXT NOT NULL,
			permission TEXT NOT NULL,
			granted_by TEXT NOT NULL,
			reason TEXT NOT NULL DEFAULT '',
			expires_unix INTEGER NOT NULL DEFAULT 0,
			revoked INTEGER NOT NULL DEFAULT 0,
			event_id INTEGER NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL
		);`,
		`CREATE INDEX IF NOT EXISTS idx_memory_grants_target ON memory_grants(target_type, target_id, revoked);`,
		`CREATE TABLE IF NOT EXISTS work_states (
			channel_id INTEGER PRIMARY KEY REFERENCES channels(id) ON DELETE CASCADE,
			issue_key TEXT NOT NULL DEFAULT '',
			branch TEXT NOT NULL DEFAULT '',
			stage TEXT NOT NULL DEFAULT '',
			goal TEXT NOT NULL DEFAULT '',
			open_findings TEXT NOT NULL DEFAULT '[]',
			decisions_made TEXT NOT NULL DEFAULT '[]',
			last_gate_summary TEXT NOT NULL DEFAULT '',
			last_handoff_by TEXT NOT NULL DEFAULT '',
			last_event_id INTEGER NOT NULL DEFAULT 0,
			updated_at TEXT NOT NULL
		);`,
		`CREATE INDEX IF NOT EXISTS idx_work_states_issue ON work_states(issue_key);`,
		`CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(
			object_id UNINDEXED,
			scope,
			kind,
			path_prefix,
			title,
			summary,
			body,
			tokenize = 'porter unicode61'
		);`,
		`CREATE TABLE IF NOT EXISTS memory_vectors (
			object_id TEXT PRIMARY KEY REFERENCES memory_objects(id) ON DELETE CASCADE,
			model TEXT NOT NULL,
			dims INTEGER NOT NULL,
			vector_blob BLOB NOT NULL,
			event_id INTEGER NOT NULL DEFAULT 0,
			updated_unix INTEGER NOT NULL DEFAULT 0
		);`,
		`CREATE TABLE IF NOT EXISTS memory_vector_models (
			name TEXT PRIMARY KEY,
			model TEXT NOT NULL,
			dims INTEGER NOT NULL,
			doc_count INTEGER NOT NULL DEFAULT 0,
			vocab_json BLOB NOT NULL,
			tfidf_blob BLOB NOT NULL,
			svd_blob BLOB NOT NULL,
			event_id INTEGER NOT NULL DEFAULT 0,
			updated_unix INTEGER NOT NULL DEFAULT 0
		);`,
		`CREATE TABLE IF NOT EXISTS projection_watermarks (
			projection_name TEXT PRIMARY KEY,
			last_event_id INTEGER NOT NULL DEFAULT 0,
			updated_unix INTEGER NOT NULL DEFAULT 0
		);`,
		`CREATE TABLE IF NOT EXISTS gate_results (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			branch TEXT NOT NULL,
			slot TEXT NOT NULL,
			tree TEXT NOT NULL,
			arm TEXT NOT NULL,
			passed INTEGER NOT NULL,
			at TEXT NOT NULL
		);`,
	}
	for _, stmt := range stmts {
		if _, err := tx.Exec(stmt); err != nil {
			if strings.Contains(stmt, "USING fts5") {
				return fmt.Errorf("migrate sqlite (build with -tags sqlite_fts5): %w", err)
			}
			return fmt.Errorf("migrate sqlite: %w", err)
		}
	}
	for _, upgrade := range []struct{ table, column, ddl string }{
		{"agent_sessions", "last_seen_memory_event_id", `ALTER TABLE agent_sessions ADD COLUMN last_seen_memory_event_id INTEGER NOT NULL DEFAULT 0`},
		{"agent_sessions", "updated_unix", `ALTER TABLE agent_sessions ADD COLUMN updated_unix INTEGER NOT NULL DEFAULT 0`},
		{"agent_runs", "injected_memory_ids", `ALTER TABLE agent_runs ADD COLUMN injected_memory_ids TEXT NOT NULL DEFAULT ''`},
		{"agent_runs", "session_reset", `ALTER TABLE agent_runs ADD COLUMN session_reset INTEGER NOT NULL DEFAULT 0`},
		{"agent_runs", "arm", `ALTER TABLE agent_runs ADD COLUMN arm TEXT NOT NULL DEFAULT ''`},
		{"agent_runs", "cache_write_tokens", `ALTER TABLE agent_runs ADD COLUMN cache_write_tokens INTEGER NOT NULL DEFAULT 0`},
		{"agent_runs", "turns", `ALTER TABLE agent_runs ADD COLUMN turns INTEGER NOT NULL DEFAULT 0`},
		{"agent_runs", "memory_only_turns", `ALTER TABLE agent_runs ADD COLUMN memory_only_turns INTEGER NOT NULL DEFAULT 0`},
		{"agent_runs", "memory_calls", `ALTER TABLE agent_runs ADD COLUMN memory_calls INTEGER NOT NULL DEFAULT 0`},
		{"agent_runs", "design_calls", `ALTER TABLE agent_runs ADD COLUMN design_calls INTEGER NOT NULL DEFAULT 0`},
		{"agent_runs", "other_mcp_calls", `ALTER TABLE agent_runs ADD COLUMN other_mcp_calls INTEGER NOT NULL DEFAULT 0`},
		{"agent_runs", "first_turn_tokens", `ALTER TABLE agent_runs ADD COLUMN first_turn_tokens INTEGER NOT NULL DEFAULT 0`},
		{"memory_objects", "owner", `ALTER TABLE memory_objects ADD COLUMN owner TEXT NOT NULL DEFAULT ''`},
		{"memory_objects", "visibility", `ALTER TABLE memory_objects ADD COLUMN visibility TEXT NOT NULL DEFAULT 'shared'`},
		{"memory_objects", "valid_from_unix", `ALTER TABLE memory_objects ADD COLUMN valid_from_unix INTEGER NOT NULL DEFAULT 0`},
		{"memory_objects", "valid_to_unix", `ALTER TABLE memory_objects ADD COLUMN valid_to_unix INTEGER NOT NULL DEFAULT 0`},
		{"memory_versions", "valid_from_unix", `ALTER TABLE memory_versions ADD COLUMN valid_from_unix INTEGER NOT NULL DEFAULT 0`},
		{"memory_versions", "valid_to_unix", `ALTER TABLE memory_versions ADD COLUMN valid_to_unix INTEGER NOT NULL DEFAULT 0`},
	} {
		var exists bool
		if err := tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM pragma_table_info(?) WHERE name = ?)`,
			upgrade.table, upgrade.column).Scan(&exists); err != nil {
			return fmt.Errorf("migrate sqlite: %w", err)
		}
		if !exists {
			if _, err := tx.Exec(upgrade.ddl); err != nil {
				return fmt.Errorf("migrate sqlite: %w", err)
			}
		}
	}
	// Upgrade existing memory_fts virtual tables created without Porter stemming.
	var ftsSQL string
	if err := tx.QueryRow(`SELECT COALESCE(sql, '') FROM sqlite_master WHERE type = 'table' AND name = 'memory_fts'`).Scan(&ftsSQL); err == nil && ftsSQL != "" && !strings.Contains(strings.ToLower(ftsSQL), "porter") {
		if _, err := tx.Exec(`DROP TABLE memory_fts`); err != nil {
			return fmt.Errorf("drop legacy memory_fts: %w", err)
		}
		if _, err := tx.Exec(`
			CREATE VIRTUAL TABLE memory_fts USING fts5(
				object_id UNINDEXED,
				scope,
				kind,
				path_prefix,
				title,
				summary,
				body,
				tokenize = 'porter unicode61'
			)`); err != nil {
			return fmt.Errorf("recreate porter memory_fts: %w", err)
		}
		rows, err := tx.Query(`
			SELECT id, obj_type, kind, scope, path_prefix, title, summary, body,
			       status, version, reinforce_count, created_by, COALESCE(NULLIF(owner, ''), created_by),
			       COALESCE(NULLIF(visibility, ''), 'shared'), source_event_id,
			       created_at, updated_at, last_used_at, updated_unix, valid_from_unix, valid_to_unix
			FROM memory_objects WHERE status = 'active'`)
		if err != nil {
			return fmt.Errorf("select active memories for fts upgrade: %w", err)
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
				return err
			}
			active = append(active, o)
		}
		rows.Close()
		for _, o := range active {
			if err := upsertFTSTx(tx, o); err != nil {
				return err
			}
		}
	}
	if _, err := tx.Exec(
		`INSERT OR IGNORE INTO channels (name, branch, created_at) VALUES ('general', '', ?)`,
		Now(),
	); err != nil {
		return fmt.Errorf("seed default channel: %w", err)
	}
	return tx.Commit()
}

// ListChannels returns all open (not archived) channels ordered with general first, then alphabetically.
func (s *Store) ListChannels() ([]Channel, error) {
	rows, err := s.db.Query(`
		SELECT c.id, c.name, c.branch, c.created_at,
		       COUNT(m.id) AS message_count
		FROM channels c
		LEFT JOIN messages m ON m.channel_id = c.id
		WHERE c.archived = 0
		GROUP BY c.id
		ORDER BY CASE WHEN c.name = 'general' THEN 0 ELSE 1 END, c.name ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("list channels: %w", err)
	}
	defer rows.Close()

	var out []Channel
	for rows.Next() {
		var ch Channel
		if err := rows.Scan(&ch.ID, &ch.Name, &ch.Branch, &ch.CreatedAt, &ch.MessageCount); err != nil {
			return nil, fmt.Errorf("scan channel: %w", err)
		}
		out = append(out, ch)
	}
	return out, rows.Err()
}

// GetChannelByID fetches a single channel by primary key.
func (s *Store) GetChannelByID(id int64) (Channel, error) {
	var ch Channel
	err := s.db.QueryRow(`
		SELECT c.id, c.name, c.branch, c.created_at,
		       COUNT(m.id) AS message_count
		FROM channels c
		LEFT JOIN messages m ON m.channel_id = c.id
		WHERE c.id = ?
		GROUP BY c.id
	`, id).Scan(&ch.ID, &ch.Name, &ch.Branch, &ch.CreatedAt, &ch.MessageCount)
	if err != nil {
		return Channel{}, err
	}
	return ch, nil
}

// GetChannel fetches a single channel by normalized name.
func (s *Store) GetChannel(rawName string) (Channel, error) {
	name, err := NormalizeChannelName(rawName)
	if err != nil {
		return Channel{}, err
	}
	var ch Channel
	err = s.db.QueryRow(`
		SELECT c.id, c.name, c.branch, c.created_at,
		       COUNT(m.id) AS message_count
		FROM channels c
		LEFT JOIN messages m ON m.channel_id = c.id
		WHERE c.name = ?
		GROUP BY c.id
	`, name).Scan(&ch.ID, &ch.Name, &ch.Branch, &ch.CreatedAt, &ch.MessageCount)
	if err != nil {
		return Channel{}, err
	}
	return ch, nil
}

// EnsureChannel gets, creates, or reopens an archived channel, optionally setting its branch when created or empty.
func (s *Store) EnsureChannel(rawName, branch string) (Channel, error) {
	name, err := NormalizeChannelName(rawName)
	if err != nil {
		return Channel{}, err
	}
	branch = strings.TrimSpace(branch)
	if _, err := s.db.Exec(
		`INSERT OR IGNORE INTO channels (name, branch, created_at) VALUES (?, ?, ?)`,
		name, branch, Now(),
	); err != nil {
		return Channel{}, fmt.Errorf("ensure channel: %w", err)
	}
	if _, err := s.db.Exec(`UPDATE channels SET archived = 0 WHERE name = ?`, name); err != nil {
		return Channel{}, fmt.Errorf("reopen channel: %w", err)
	}
	ch, err := s.GetChannel(name)
	if err != nil {
		return Channel{}, err
	}
	if branch != "" && ch.Branch == "" {
		if err := s.SetChannelBranch(ch.ID, branch); err != nil {
			return Channel{}, err
		}
		ch.Branch = branch
	}
	return ch, nil
}

// ArchiveChannel hides a channel from ListChannels and drops its agent sessions; history is kept.
func (s *Store) ArchiveChannel(channelID int64) error {
	if _, err := s.db.Exec(`UPDATE channels SET archived = 1 WHERE id = ?`, channelID); err != nil {
		return err
	}
	return s.ResetSessions(channelID, "all")
}

// SetChannelBranch binds or clears the git branch for a channel.
func (s *Store) SetChannelBranch(channelID int64, branch string) error {
	_, err := s.db.Exec(`UPDATE channels SET branch = ? WHERE id = ?`, strings.TrimSpace(branch), channelID)
	return err
}

// PostMessage inserts a new message into a channel.
func (s *Store) PostMessage(channelID int64, sender, body string, hop int, runID int64) (Message, error) {
	sender = strings.TrimSpace(sender)
	body = strings.TrimRight(body, "\r\n")
	if sender == "" {
		return Message{}, errors.New("sender must not be empty")
	}
	if strings.TrimSpace(body) == "" {
		return Message{}, errors.New("message body must not be empty")
	}
	ts := Now()
	res, err := s.db.Exec(
		`INSERT INTO messages (channel_id, sender, body, hop, run_id, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
		channelID, sender, body, hop, runID, ts,
	)
	if err != nil {
		return Message{}, fmt.Errorf("insert message: %w", err)
	}
	id, err := res.LastInsertId()
	if err != nil {
		return Message{}, err
	}
	return Message{
		ID:        id,
		ChannelID: channelID,
		Sender:    sender,
		Body:      body,
		Hop:       hop,
		RunID:     runID,
		CreatedAt: ts,
	}, nil
}

// ListMessages returns up to limit recent messages in chronological order.
func (s *Store) ListMessages(channelID int64, limit int) ([]Message, error) {
	if limit <= 0 {
		limit = 200
	}
	rows, err := s.db.Query(`
		SELECT id, channel_id, sender, body, hop, run_id, created_at
		FROM (
			SELECT id, channel_id, sender, body, hop, run_id, created_at
			FROM messages
			WHERE channel_id = ?
			ORDER BY id DESC
			LIMIT ?
		)
		ORDER BY id ASC
	`, channelID, limit)
	if err != nil {
		return nil, fmt.Errorf("list messages: %w", err)
	}
	defer rows.Close()
	return scanMessages(rows)
}

// ListMessagesSince returns messages in a channel with id > afterID in chronological order.
func (s *Store) ListMessagesSince(channelID, afterID int64) ([]Message, error) {
	rows, err := s.db.Query(`
		SELECT id, channel_id, sender, body, hop, run_id, created_at
		FROM messages
		WHERE channel_id = ? AND id > ?
		ORDER BY id ASC
	`, channelID, afterID)
	if err != nil {
		return nil, fmt.Errorf("list messages since: %w", err)
	}
	defer rows.Close()
	return scanMessages(rows)
}

func scanMessages(rows *sql.Rows) ([]Message, error) {
	var out []Message
	for rows.Next() {
		var m Message
		if err := rows.Scan(&m.ID, &m.ChannelID, &m.Sender, &m.Body, &m.Hop, &m.RunID, &m.CreatedAt); err != nil {
			return nil, fmt.Errorf("scan message: %w", err)
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// GetSession returns the stored CLI session and unread cursors for (channelID, agent).
func (s *Store) GetSession(channelID int64, agent string) (Session, error) {
	var sess Session
	err := s.db.QueryRow(`
		SELECT channel_id, agent, session_id, last_seen_msg_id, last_seen_memory_event_id, updated_at, updated_unix
		FROM agent_sessions
		WHERE channel_id = ? AND agent = ?
	`, channelID, agent).Scan(
		&sess.ChannelID, &sess.Agent, &sess.SessionID,
		&sess.LastSeenMsgID, &sess.LastSeenMemoryEventID,
		&sess.UpdatedAt, &sess.UpdatedUnix,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return Session{ChannelID: channelID, Agent: agent}, nil
	}
	return sess, err
}

// UpsertSession saves an agent's session ID and last-seen message ID for a channel.
func (s *Store) UpsertSession(channelID int64, agent, sessionID string, lastSeenMsgID int64) error {
	now, unix := Now(), time.Now().Unix()
	_, err := s.db.Exec(`
		INSERT INTO agent_sessions (channel_id, agent, session_id, last_seen_msg_id, updated_at, updated_unix)
		VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT(channel_id, agent) DO UPDATE SET
			session_id = excluded.session_id,
			last_seen_msg_id = excluded.last_seen_msg_id,
			updated_at = excluded.updated_at,
			updated_unix = excluded.updated_unix
	`, channelID, agent, sessionID, lastSeenMsgID, now, unix)
	return err
}

// UpsertSessionWithMemory saves an agent's session ID, message cursor, and memory event cursor.
func (s *Store) UpsertSessionWithMemory(channelID int64, agent, sessionID string, lastSeenMsgID, lastSeenMemoryEventID int64) error {
	now, unix := Now(), time.Now().Unix()
	_, err := s.db.Exec(`
		INSERT INTO agent_sessions (channel_id, agent, session_id, last_seen_msg_id, last_seen_memory_event_id, updated_at, updated_unix)
		VALUES (?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(channel_id, agent) DO UPDATE SET
			session_id = excluded.session_id,
			last_seen_msg_id = excluded.last_seen_msg_id,
			last_seen_memory_event_id = excluded.last_seen_memory_event_id,
			updated_at = excluded.updated_at,
			updated_unix = excluded.updated_unix
	`, channelID, agent, sessionID, lastSeenMsgID, lastSeenMemoryEventID, now, unix)
	return err
}

// ResetSessions clears saved session IDs in a channel for one agent or all agents.
func (s *Store) ResetSessions(channelID int64, agent string) error {
	now, unix := Now(), time.Now().Unix()
	if agent == "" || agent == "all" {
		_, err := s.db.Exec(`UPDATE agent_sessions SET session_id = '', updated_at = ?, updated_unix = ? WHERE channel_id = ?`, now, unix, channelID)
		return err
	}
	_, err := s.db.Exec(`UPDATE agent_sessions SET session_id = '', updated_at = ?, updated_unix = ? WHERE channel_id = ? AND agent = ?`, now, unix, channelID, agent)
	return err
}

// CreateRun records the start of an agent execution turn.
func (s *Store) CreateRun(channelID int64, agent string, triggerMsgID int64, hop int) (int64, error) {
	res, err := s.db.Exec(
		`INSERT INTO agent_runs (channel_id, agent, trigger_msg_id, hop, status, started_at) VALUES (?, ?, ?, ?, 'running', ?)`,
		channelID, agent, triggerMsgID, hop, Now(),
	)
	if err != nil {
		return 0, fmt.Errorf("create run: %w", err)
	}
	return res.LastInsertId()
}

// UpdateRun updates the status, summary, and finish timestamp of an agent run.
func (s *Store) UpdateRun(runID int64, status, summary, errMsg string) error {
	_, err := s.db.Exec(
		`UPDATE agent_runs SET status = ?, summary = ?, error = ?, finished_at = ? WHERE id = ?`,
		status, summary, errMsg, Now(), runID,
	)
	return err
}

func (s *Store) SetRunTokens(runID, input, cached, output int64) error {
	_, err := s.db.Exec(`UPDATE agent_runs SET input_tokens = ?, cached_tokens = ?, output_tokens = ? WHERE id = ?`,
		input, cached, output, runID)
	return err
}

// SetRunMemory records which memory IDs were injected for a run and whether the session was auto-reset.
func (s *Store) SetRunMemory(runID int64, memoryIDs []string, sessionReset bool) error {
	reset := 0
	if sessionReset {
		reset = 1
	}
	_, err := s.db.Exec(`UPDATE agent_runs SET injected_memory_ids = ?, session_reset = ? WHERE id = ?`,
		strings.Join(memoryIDs, ","), reset, runID)
	return err
}

// LastCompletedRun returns the most recent completed run for (channelID, agent), if any.
func (s *Store) LastCompletedRun(channelID int64, agent string) (Run, bool, error) {
	var r Run
	var reset int
	err := s.db.QueryRow(`
		SELECT r.id, r.channel_id, COALESCE(c.name, ''), r.agent, r.trigger_msg_id, r.hop,
		       r.status, r.summary, r.error, r.started_at, r.finished_at,
		       r.input_tokens, r.cached_tokens, r.output_tokens,
		       r.injected_memory_ids, r.session_reset
		FROM agent_runs r
		LEFT JOIN channels c ON c.id = r.channel_id
		WHERE r.channel_id = ? AND r.agent = ? AND r.status = 'done'
		ORDER BY r.id DESC
		LIMIT 1
	`, channelID, agent).Scan(
		&r.ID, &r.ChannelID, &r.ChannelName, &r.Agent, &r.TriggerMsgID, &r.Hop,
		&r.Status, &r.Summary, &r.Error, &r.StartedAt, &r.FinishedAt,
		&r.InputTokens, &r.CachedTokens, &r.OutputTokens,
		&r.InjectedMemoryIDs, &reset,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return Run{}, false, nil
	}
	r.SessionReset = reset != 0
	return r, err == nil, err
}

func (s *Store) RelayedRunsSinceHuman(channelID int64) (int, error) {
	var n int
	err := s.db.QueryRow(`
		SELECT COUNT(*) FROM agent_runs
		WHERE channel_id = ? AND hop > 0 AND trigger_msg_id >
			COALESCE((SELECT MAX(id) FROM messages WHERE channel_id = ? AND sender = 'YOU'), 0)
	`, channelID, channelID).Scan(&n)
	return n, err
}

func (s *Store) Setting(key string) (string, error) {
	var value string
	err := s.db.QueryRow(`SELECT value FROM settings WHERE key = ?`, key).Scan(&value)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	return value, err
}

func (s *Store) SetSetting(key, value string) error {
	_, err := s.db.Exec(`INSERT INTO settings (key, value) VALUES (?, ?)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value`, key, value)
	return err
}

func (s *Store) InterruptStaleRuns() error {
	_, err := s.db.Exec(`UPDATE agent_runs
		SET status = 'interrupted', finished_at = ?, error = 'previous coordinator exited before recording a result'
		WHERE status = 'running'`, Now())
	return err
}

// RecentRuns returns the newest agent runs across all channels.
func (s *Store) RecentRuns(limit int) ([]Run, error) {
	if limit <= 0 {
		limit = 20
	}
	rows, err := s.db.Query(`
		SELECT r.id, r.channel_id, COALESCE(c.name, ''), r.agent, r.trigger_msg_id, r.hop,
		       r.status, r.summary, r.error, r.started_at, r.finished_at,
		       r.input_tokens, r.cached_tokens, r.output_tokens,
		       r.injected_memory_ids, r.session_reset
		FROM agent_runs r
		LEFT JOIN channels c ON c.id = r.channel_id
		ORDER BY r.id DESC
		LIMIT ?
	`, limit)
	if err != nil {
		return nil, fmt.Errorf("recent runs: %w", err)
	}
	defer rows.Close()

	var out []Run
	for rows.Next() {
		var r Run
		var reset int
		if err := rows.Scan(
			&r.ID, &r.ChannelID, &r.ChannelName, &r.Agent, &r.TriggerMsgID, &r.Hop,
			&r.Status, &r.Summary, &r.Error, &r.StartedAt, &r.FinishedAt,
			&r.InputTokens, &r.CachedTokens, &r.OutputTokens,
			&r.InjectedMemoryIDs, &reset,
		); err != nil {
			return nil, fmt.Errorf("scan run: %w", err)
		}
		r.SessionReset = reset != 0
		out = append(out, r)
	}
	return out, rows.Err()
}
