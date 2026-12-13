package store

import (
	"errors"
	"fmt"
	"path/filepath"
	"regexp"
	"slices"
	"sync"
	"testing"
)

func TestStoreLifecycleAndWAL(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), ".factory", "factory.db")
	st, err := Open(dbPath)
	if err != nil {
		t.Fatalf("Open() error = %v", err)
	}
	defer st.Close()

	var mode string
	if err := st.db.QueryRow(`PRAGMA journal_mode;`).Scan(&mode); err != nil {
		t.Fatalf("PRAGMA journal_mode error = %v", err)
	}
	if mode != "wal" {
		t.Fatalf("journal_mode = %q, want wal", mode)
	}

	ch, err := st.GetChannel("general")
	if err != nil {
		t.Fatalf("GetChannel(general) error = %v", err)
	}
	if ch.Name != "general" {
		t.Fatalf("seeded channel = %q, want general", ch.Name)
	}

	feat, err := st.EnsureChannel("#Sync-Rules", "feat/sync-rules")
	if err != nil {
		t.Fatalf("EnsureChannel error = %v", err)
	}
	if feat.Name != "sync-rules" || feat.Branch != "feat/sync-rules" {
		t.Fatalf("got channel (%q, %q), want (sync-rules, feat/sync-rules)", feat.Name, feat.Branch)
	}

	m1, err := st.PostMessage(feat.ID, "YOU", "@agy inspect specs", 0, 0)
	if err != nil {
		t.Fatalf("PostMessage m1 error = %v", err)
	}
	tsRe := regexp.MustCompile(`^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [A-Z0-9+-]+$`)
	if !tsRe.MatchString(m1.CreatedAt) {
		t.Fatalf("timestamp %q does not match the timestamp format", m1.CreatedAt)
	}

	m2, err := st.PostMessage(feat.ID, "AGY", "Draft ready for @claude", 0, 1)
	if err != nil {
		t.Fatalf("PostMessage m2 error = %v", err)
	}

	delta, err := st.ListMessagesSince(feat.ID, m1.ID)
	if err != nil {
		t.Fatalf("ListMessagesSince error = %v", err)
	}
	if len(delta) != 1 || delta[0].ID != m2.ID {
		t.Fatalf("delta = %+v, want only m2 (%d)", delta, m2.ID)
	}

	if err := st.UpsertSession(feat.ID, "agy", "sess-123", m2.ID); err != nil {
		t.Fatalf("UpsertSession error = %v", err)
	}
	sess, err := st.GetSession(feat.ID, "agy")
	if err != nil || sess.SessionID != "sess-123" || sess.LastSeenMsgID != m2.ID {
		t.Fatalf("GetSession = %+v, err=%v", sess, err)
	}

	if err := st.ResetSessions(feat.ID, "agy"); err != nil {
		t.Fatalf("ResetSessions error = %v", err)
	}
	sessAfter, _ := st.GetSession(feat.ID, "agy")
	if sessAfter.SessionID != "" || sessAfter.LastSeenMsgID != m2.ID {
		t.Fatalf("ResetSessions = %+v, expected empty SessionID and preserved watermark", sessAfter)
	}

	runID, err := st.CreateRun(feat.ID, "agy", m1.ID, 0)
	if err != nil {
		t.Fatalf("CreateRun error = %v", err)
	}
	if err := st.UpdateRun(runID, "done", "drafted spec", ""); err != nil {
		t.Fatalf("UpdateRun error = %v", err)
	}
	runs, err := st.RecentRuns(5)
	if err != nil || len(runs) != 1 || runs[0].Status != "done" || runs[0].ChannelName != "sync-rules" {
		t.Fatalf("RecentRuns = %+v, err=%v", runs, err)
	}
}

func TestStoreConcurrentWrites(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "factory.db")
	st, err := Open(dbPath)
	if err != nil {
		t.Fatalf("Open() error = %v", err)
	}
	defer st.Close()

	ch, err := st.GetChannel("general")
	if err != nil {
		t.Fatalf("GetChannel error = %v", err)
	}

	const workers = 10
	var wg sync.WaitGroup
	errs := make(chan error, workers)
	for i := range workers {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			_, err := st.PostMessage(ch.ID, "CODEX", fmt.Sprintf("concurrent msg %d", idx), 0, 0)
			if err != nil {
				errs <- err
			}
		}(i)
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		t.Fatalf("concurrent PostMessage error = %v", err)
	}

	msgs, err := st.ListMessages(ch.ID, 50)
	if err != nil || len(msgs) != workers {
		t.Fatalf("ListMessages len=%d err=%v, want %d", len(msgs), err, workers)
	}
}

func TestArchiveChannelHidesAndReopens(t *testing.T) {
	st, err := Open(filepath.Join(t.TempDir(), "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	ch, _ := st.EnsureChannel("feat-x", "feat/x")
	if _, err := st.PostMessage(ch.ID, "YOU", "hello", 0, 0); err != nil {
		t.Fatal(err)
	}
	if err := st.ArchiveChannel(ch.ID); err != nil {
		t.Fatal(err)
	}
	if chs, _ := st.ListChannels(); len(chs) != 1 || chs[0].Name != "general" {
		t.Fatalf("archived channel still listed: %+v", chs)
	}
	reopened, err := st.EnsureChannel("feat-x", "")
	if err != nil || reopened.ID != ch.ID || reopened.MessageCount != 1 || reopened.Branch != "feat/x" {
		t.Fatalf("reopen = %+v err=%v, want same channel with history", reopened, err)
	}
	if chs, _ := st.ListChannels(); len(chs) != 2 {
		t.Fatalf("reopened channel not listed: %+v", chs)
	}
}

func TestIssues(t *testing.T) {
	st, err := Open(filepath.Join(t.TempDir(), "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mk := func(typ, title, parent string) Issue {
		t.Helper()
		i, err := st.CreateIssue("FAC", Issue{Type: typ, Title: title, Status: "Backlog", Parent: parent}, "tester")
		if err != nil {
			t.Fatalf("create %s %q: %v", typ, title, err)
		}
		return i
	}
	epic := mk("epic", "Sign in", "")
	story := mk("story", "Password reset", epic.Key)
	bug := mk("bug", "Reset link expires early", "")
	if story.Key != "FAC-2" || story.Rank != 2 || story.Channel != "fac-2-password-reset" || story.Parent != "FAC-1" {
		t.Fatalf("story = %+v", story)
	}
	for _, bad := range []Issue{
		{Type: "subtask", Title: "orphan"},
		{Type: "subtask", Title: "under epic", Parent: epic.Key},
		{Type: "story", Title: "under story", Parent: story.Key},
		{Type: "epic", Title: "nested", Parent: epic.Key},
		{Type: "story", Title: " "},
		{Type: "chore", Title: "x"},
	} {
		bad.Status = "Backlog"
		if _, err := st.CreateIssue("FAC", bad, "tester"); err == nil {
			t.Fatalf("create %+v succeeded, want an error", bad)
		}
	}

	if _, err := st.UpdateIssue("fac-2", map[string]string{"status": "In Progress", "branch": "feat/reset"}, "builder"); err != nil {
		t.Fatal(err)
	}
	if _, err := st.UpdateIssue(story.Key, map[string]string{"rank": "1"}, "builder"); err == nil {
		t.Fatal("setting rank through UpdateIssue succeeded")
	}
	if err := st.CommentIssue(story.Key, "builder", "Done."); err != nil {
		t.Fatal(err)
	}
	comments, _ := st.IssueComments(story.Key)
	if len(comments) != 3 || comments[1].Text != "Moved from Backlog to In Progress." || comments[2].Who != "builder" {
		t.Fatalf("comments = %+v", comments)
	}

	if err := st.LinkIssues(bug.Key, story.Key, "blocks"); err != nil {
		t.Fatal(err)
	}
	if links, _ := st.IssueLinks(story.Key); len(links) != 1 || links[0].Issue != bug.Key || links[0].Outgoing {
		t.Fatalf("links = %+v", links)
	}

	if err := st.RankIssue(bug.Key, epic.Key); err != nil {
		t.Fatal(err)
	}
	all, _ := st.ListIssues()
	if got := []string{all[0].Key, all[1].Key, all[2].Key}; !slices.Equal(got, []string{"FAC-3", "FAC-1", "FAC-2"}) {
		t.Fatalf("rank order = %v", got)
	}
	if err := st.RankIssue(bug.Key, ""); err != nil {
		t.Fatal(err)
	}
	if last, _ := st.GetIssue(bug.Key); last.Rank != 3 {
		t.Fatalf("bug rank = %d, want 3", last.Rank)
	}
	if _, err := st.GetIssue("FAC-99"); !errors.Is(err, ErrNoIssue) {
		t.Fatalf("missing issue error = %v", err)
	}
}
