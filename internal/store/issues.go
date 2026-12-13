package store

import (
	"database/sql"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"
)

var (
	ErrNoIssue   = errors.New("no issue with that key")
	IssueTypes   = []string{"epic", "story", "task", "bug", "subtask"}
	Priorities   = []string{"low", "medium", "high", "urgent"}
	LinkTypes    = []string{"blocks", "relates", "duplicates"}
	issueColumns = `key, type, title, description, status, priority, parent, branch`
)

type Issue struct {
	Key         string `json:"key"`
	Rank        int    `json:"rank"`
	Type        string `json:"type"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
	Status      string `json:"status"`
	Priority    string `json:"priority"`
	Parent      string `json:"parent"`
	Branch      string `json:"branch"`
	Channel     string `json:"channel"`
}

type IssueComment struct {
	Who  string `json:"who"`
	At   int64  `json:"at"`
	Text string `json:"text"`
}

type IssueLink struct {
	Type     string `json:"type"`
	Issue    string `json:"issue"`
	Outgoing bool   `json:"outgoing"`
}

var nonSlug = regexp.MustCompile(`[^a-z0-9]+`)

func channelName(key, title string) string {
	slug := strings.Trim(nonSlug.ReplaceAllString(strings.ToLower(title), "-"), "-")
	if len(slug) > 40 {
		slug = strings.Trim(slug[:40], "-")
	}
	return strings.ToLower(strings.Trim(key+"-"+slug, "-"))
}

type queryer interface {
	QueryRow(query string, args ...any) *sql.Row
}

func getIssue(q queryer, key string) (Issue, error) {
	var i Issue
	err := q.QueryRow(`SELECT `+issueColumns+`,
		(SELECT COUNT(*) FROM issues o WHERE o.rank <= issues.rank)
		FROM issues WHERE key = ? COLLATE NOCASE`, key).
		Scan(&i.Key, &i.Type, &i.Title, &i.Description, &i.Status, &i.Priority, &i.Parent, &i.Branch, &i.Rank)
	if errors.Is(err, sql.ErrNoRows) {
		return i, fmt.Errorf("%w: %s", ErrNoIssue, key)
	}
	i.Channel = channelName(i.Key, i.Title)
	return i, err
}

func (s *Store) GetIssue(key string) (Issue, error) { return getIssue(s.db, key) }

func (s *Store) ListIssues() ([]Issue, error) {
	rows, err := s.db.Query(`SELECT key, type, title, status, priority, parent, branch FROM issues ORDER BY rank`)
	if err != nil {
		return nil, fmt.Errorf("list issues: %w", err)
	}
	defer rows.Close()
	out := []Issue{}
	for rows.Next() {
		i := Issue{Rank: len(out) + 1}
		if err := rows.Scan(&i.Key, &i.Type, &i.Title, &i.Status, &i.Priority, &i.Parent, &i.Branch); err != nil {
			return nil, err
		}
		i.Channel = channelName(i.Key, i.Title)
		out = append(out, i)
	}
	return out, rows.Err()
}

func checkParent(q queryer, typ, parent string) (string, error) {
	if parent == "" {
		if typ == "subtask" {
			return "", errors.New("a subtask needs a story, task or bug as its parent")
		}
		return "", nil
	}
	p, err := getIssue(q, parent)
	if err != nil {
		return "", fmt.Errorf("parent: %w", err)
	}
	switch {
	case typ == "epic":
		return "", errors.New("an epic has no parent")
	case typ == "subtask" && (p.Type == "epic" || p.Type == "subtask"):
		return "", errors.New("a subtask needs a story, task or bug as its parent")
	case typ != "subtask" && p.Type != "epic":
		return "", fmt.Errorf("a %s can only have an epic as its parent", typ)
	}
	return p.Key, nil
}

// CreateIssue keys the issue <prefix>-<n> and ranks it last. Type, Title and Status are required.
func (s *Store) CreateIssue(prefix string, in Issue, who string) (Issue, error) {
	in.Title = strings.TrimSpace(in.Title)
	if in.Priority == "" {
		in.Priority = "medium"
	}
	switch {
	case in.Title == "":
		return Issue{}, errors.New("title is required")
	case !slices.Contains(IssueTypes, in.Type):
		return Issue{}, fmt.Errorf("type must be one of: %s", strings.Join(IssueTypes, ", "))
	case !slices.Contains(Priorities, in.Priority):
		return Issue{}, fmt.Errorf("priority must be one of: %s", strings.Join(Priorities, ", "))
	}
	tx, err := s.db.Begin()
	if err != nil {
		return Issue{}, err
	}
	defer tx.Rollback()
	parent, err := checkParent(tx, in.Type, in.Parent)
	if err != nil {
		return Issue{}, err
	}
	var n int64
	var rank float64
	if err := tx.QueryRow(`SELECT COALESCE(MAX(id), 0) + 1, COALESCE(MAX(rank), 0) + 1 FROM issues`).Scan(&n, &rank); err != nil {
		return Issue{}, err
	}
	key := fmt.Sprintf("%s-%d", prefix, n)
	now := Now()
	if _, err := tx.Exec(`INSERT INTO issues (id, `+issueColumns+`, rank, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		n, key, in.Type, in.Title, in.Description, in.Status, in.Priority, parent, in.Branch, rank, now, now); err != nil {
		return Issue{}, fmt.Errorf("create issue: %w", err)
	}
	if err := comment(tx, key, who, "Created in "+in.Status+"."); err != nil {
		return Issue{}, err
	}
	if err := tx.Commit(); err != nil {
		return Issue{}, err
	}
	return s.GetIssue(key)
}

type execer interface {
	Exec(query string, args ...any) (sql.Result, error)
}

func comment(x execer, key, who, text string) error {
	_, err := x.Exec(`INSERT INTO issue_comments (issue_key, who, text, at) VALUES (?, ?, ?, ?)`, key, who, text, time.Now().Unix())
	return err
}

var editable = []string{"title", "description", "status", "priority", "parent", "branch"}

// UpdateIssue sets the named fields (title, description, status, priority, parent, branch) and records a status change as a comment.
func (s *Store) UpdateIssue(key string, set map[string]string, who string) (Issue, error) {
	tx, err := s.db.Begin()
	if err != nil {
		return Issue{}, err
	}
	defer tx.Rollback()
	old, err := getIssue(tx, key)
	if err != nil {
		return Issue{}, err
	}
	for field, value := range set {
		switch {
		case !slices.Contains(editable, field):
			return Issue{}, fmt.Errorf("cannot set %q; fields are: %s", field, strings.Join(editable, ", "))
		case field == "title" && strings.TrimSpace(value) == "":
			return Issue{}, errors.New("title is required")
		case field == "priority" && !slices.Contains(Priorities, value):
			return Issue{}, fmt.Errorf("priority must be one of: %s", strings.Join(Priorities, ", "))
		case field == "parent":
			if value, err = checkParent(tx, old.Type, value); err != nil {
				return Issue{}, err
			}
			if strings.EqualFold(value, old.Key) {
				return Issue{}, errors.New("an issue cannot be its own parent")
			}
		}
		// The column name comes from the editable list above, never from the caller.
		if _, err := tx.Exec(`UPDATE issues SET `+field+` = ?, updated_at = ? WHERE key = ?`, value, Now(), old.Key); err != nil {
			return Issue{}, err
		}
	}
	if status, ok := set["status"]; ok && status != old.Status {
		if err := comment(tx, old.Key, who, fmt.Sprintf("Moved from %s to %s.", old.Status, status)); err != nil {
			return Issue{}, err
		}
	}
	if err := tx.Commit(); err != nil {
		return Issue{}, err
	}
	return s.GetIssue(old.Key)
}

func (s *Store) CommentIssue(key, who, text string) error {
	if strings.TrimSpace(text) == "" {
		return errors.New("comment is empty")
	}
	issue, err := s.GetIssue(key)
	if err != nil {
		return err
	}
	return comment(s.db, issue.Key, who, text)
}

func (s *Store) IssueComments(key string) ([]IssueComment, error) {
	rows, err := s.db.Query(`SELECT who, at, text FROM issue_comments WHERE issue_key = ? COLLATE NOCASE ORDER BY id`, key)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []IssueComment{}
	for rows.Next() {
		var c IssueComment
		if err := rows.Scan(&c.Who, &c.At, &c.Text); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// LinkIssues records "<from> <type> <to>", for example a prerequisite that blocks its dependent.
func (s *Store) LinkIssues(from, to, typ string) error {
	if !slices.Contains(LinkTypes, typ) {
		return fmt.Errorf("link type must be one of: %s", strings.Join(LinkTypes, ", "))
	}
	a, err := s.GetIssue(from)
	if err != nil {
		return err
	}
	b, err := s.GetIssue(to)
	if err != nil {
		return err
	}
	if a.Key == b.Key {
		return errors.New("an issue cannot link to itself")
	}
	_, err = s.db.Exec(`INSERT OR IGNORE INTO issue_links (from_key, to_key, type) VALUES (?, ?, ?)`, a.Key, b.Key, typ)
	return err
}

func (s *Store) IssueLinks(key string) ([]IssueLink, error) {
	rows, err := s.db.Query(`
		SELECT type, to_key, 1 FROM issue_links WHERE from_key = ?1 COLLATE NOCASE
		UNION ALL
		SELECT type, from_key, 0 FROM issue_links WHERE to_key = ?1 COLLATE NOCASE`, key)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []IssueLink{}
	for rows.Next() {
		var l IssueLink
		if err := rows.Scan(&l.Type, &l.Issue, &l.Outgoing); err != nil {
			return nil, err
		}
		out = append(out, l)
	}
	return out, rows.Err()
}

// RankIssue moves an issue directly above another in the backlog, or to the bottom when before is "".
func (s *Store) RankIssue(key, before string) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	issue, err := getIssue(tx, key)
	if err != nil {
		return err
	}
	var rank float64
	if before == "" {
		err = tx.QueryRow(`SELECT MAX(rank) + 1 FROM issues`).Scan(&rank)
	} else {
		var target Issue
		if target, err = getIssue(tx, before); err != nil {
			return err
		}
		if target.Key == issue.Key {
			return nil
		}
		// shortcut: midpoint ranks lose precision after ~50 inserts into one gap, renumber the column if ranking ever misorders.
		err = tx.QueryRow(`SELECT (t.rank + COALESCE((SELECT MAX(rank) FROM issues WHERE rank < t.rank AND key <> ?2), t.rank - 1)) / 2
			FROM issues t WHERE t.key = ?1`, target.Key, issue.Key).Scan(&rank)
	}
	if err != nil {
		return err
	}
	if _, err := tx.Exec(`UPDATE issues SET rank = ?, updated_at = ? WHERE key = ?`, rank, Now(), issue.Key); err != nil {
		return err
	}
	return tx.Commit()
}
