package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"slices"
	"strings"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

const issueUsage = `factory issue list [--status <status>] [--json]
factory issue show <key>
factory issue create --type <epic|story|task|bug|subtask> --title <title> [--parent <key>] [--priority <low|medium|high|urgent>] [--status <status>] [description... | stdin]
factory issue comment <key> <text... | stdin>
factory issue move <key> <status>
factory issue set <key> <title|description|priority|parent|branch> <value... | stdin>
factory issue link <from> <blocks|relates|duplicates> <to>
factory issue rank <key> [--before <key>]     (no --before moves it to the bottom)

An epic has no parent. A story, task or bug may have an epic as its parent. A subtask needs a story, task or bug.
`

// actor names who is acting and checks an agent's rights; a person at the terminal may do anything.
func actor(action, status string) (string, error) {
	name := os.Getenv("FACTORY_AGENT")
	if name == "" {
		return agents.Sponsor, nil
	}
	id, ok := agents.ParseAgentID(name)
	if !ok {
		return "", fmt.Errorf("FACTORY_AGENT=%q is not an agent in %s", name, agents.ConfigFile)
	}
	meta := agents.Registry[id]
	if action == "comment" || meta.Allows(action) || (action == "move" && meta.Allows("move:"+status)) {
		return meta.Display, nil
	}
	return "", fmt.Errorf("%s may not %s issues (its rights beyond commenting: %s); hand this to a teammate who can", id, action, strings.Join(meta.Can, ", "))
}

func status(raw string) (string, error) {
	i := slices.IndexFunc(agents.Statuses, func(s string) bool { return strings.EqualFold(s, strings.TrimSpace(raw)) })
	if i < 0 {
		return "", fmt.Errorf("status must be one of: %s", strings.Join(agents.Statuses, ", "))
	}
	return agents.Statuses[i], nil
}

func runIssue(args []string, defaultDB string, out io.Writer) error {
	if len(args) == 0 || args[0] == "help" {
		fmt.Fprint(out, issueUsage)
		return nil
	}
	cmd := args[0]
	fs := flag.NewFlagSet("issue "+cmd, flag.ContinueOnError)
	dbPath := fs.String("db", defaultDB, "SQLite database path")
	filter := fs.String("status", "", "Status")
	asJSON := fs.Bool("json", false, "Print JSON")
	typ := fs.String("type", "", "Issue type")
	title := fs.String("title", "", "Title")
	parent := fs.String("parent", "", "Parent issue key")
	priority := fs.String("priority", "", "Priority")
	before := fs.String("before", "", "Rank directly above this issue")
	if err := fs.Parse(args[1:]); err != nil {
		return err
	}
	rest := fs.Args()
	need := func(n int, what string) error {
		if len(rest) < n {
			return fmt.Errorf("usage: factory issue %s %s", cmd, what)
		}
		return nil
	}

	st, err := store.Open(*dbPath)
	if err != nil {
		return err
	}
	defer st.Close()

	switch cmd {
	case "list":
		issues, err := st.ListIssues()
		if err != nil {
			return err
		}
		if *filter != "" {
			want, err := status(*filter)
			if err != nil {
				return err
			}
			issues = slices.DeleteFunc(issues, func(i store.Issue) bool { return i.Status != want })
		}
		if *asJSON {
			return json.NewEncoder(out).Encode(issues)
		}
		for _, i := range issues {
			fmt.Fprintf(out, "%3d  %-8s %-8s %-12s %s%s\n", i.Rank, i.Key, i.Type, i.Status, i.Title, parentNote(i.Parent))
		}
		return nil
	case "show":
		if err := need(1, "<key>"); err != nil {
			return err
		}
		return showIssue(st, rest[0], out)
	case "create":
		st0 := agents.Statuses[0]
		if *filter != "" {
			if st0, err = status(*filter); err != nil {
				return err
			}
		}
		who, err := actor("create", "")
		if err != nil {
			return err
		}
		description, _ := readBody(rest)
		issue, err := st.CreateIssue(agents.IssueKey, store.Issue{Type: *typ, Title: *title, Parent: *parent, Priority: *priority, Status: st0, Description: description}, who)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "%s created: %s\n", issue.Key, issue.Title)
		return nil
	case "comment":
		if err := need(1, "<key> <text>"); err != nil {
			return err
		}
		who, err := actor("comment", "")
		if err != nil {
			return err
		}
		text, err := readBody(rest[1:])
		if err != nil {
			return err
		}
		return st.CommentIssue(rest[0], who, text)
	case "move":
		if err := need(2, "<key> <status>"); err != nil {
			return err
		}
		to, err := status(strings.Join(rest[1:], " "))
		if err != nil {
			return err
		}
		who, err := actor("move", to)
		if err != nil {
			return err
		}
		issue, err := st.UpdateIssue(rest[0], map[string]string{"status": to}, who)
		if err != nil {
			return err
		}
		if chID, ok, err := st.ChannelIDByIssue(issue.Key); err == nil && ok {
			_, _ = st.UpsertWorkState(store.WorkState{
				ChannelID: chID,
				IssueKey:  issue.Key,
				Branch:    issue.Branch,
				Stage:     issue.Status,
			}, who, "issue_move", 0, 0)
		}
		fmt.Fprintf(out, "%s is %s\n", issue.Key, issue.Status)
		return nil
	case "set":
		if err := need(2, "<key> <field> <value>"); err != nil {
			return err
		}
		if rest[1] == "status" {
			return errors.New("use `factory issue move <key> <status>`")
		}
		who, err := actor("set", "")
		if err != nil {
			return err
		}
		value, err := readBody(rest[2:])
		if err != nil && rest[1] != "parent" && rest[1] != "branch" {
			return err
		}
		updated, err := st.UpdateIssue(rest[0], map[string]string{rest[1]: strings.TrimSpace(value)}, who)
		if err == nil && rest[1] == "branch" {
			if chID, ok, err := st.ChannelIDByIssue(updated.Key); err == nil && ok {
				_, _ = st.UpsertWorkState(store.WorkState{
					ChannelID: chID,
					IssueKey:  updated.Key,
					Branch:    updated.Branch,
				}, who, "issue_branch", 0, 0)
			}
		}
		return err
	case "link":
		if err := need(3, "<from> <type> <to>"); err != nil {
			return err
		}
		if _, err := actor("link", ""); err != nil {
			return err
		}
		return st.LinkIssues(rest[0], rest[2], rest[1])
	case "rank":
		if err := need(1, "<key> [--before <key>]"); err != nil {
			return err
		}
		if _, err := actor("rank", ""); err != nil {
			return err
		}
		return st.RankIssue(rest[0], *before)
	default:
		return fmt.Errorf("unknown issue command %q\n%s", cmd, issueUsage)
	}
}

func parentNote(parent string) string {
	if parent == "" {
		return ""
	}
	return "  (" + parent + ")"
}

func showIssue(st *store.Store, key string, out io.Writer) error {
	i, err := st.GetIssue(key)
	if err != nil {
		return err
	}
	links, err := st.IssueLinks(i.Key)
	if err != nil {
		return err
	}
	comments, err := st.IssueComments(i.Key)
	if err != nil {
		return err
	}
	fmt.Fprintf(out, "%s  %s\ntype: %s  status: %s  priority: %s  rank: %d\n", i.Key, i.Title, i.Type, i.Status, i.Priority, i.Rank)
	if i.Parent != "" {
		fmt.Fprintf(out, "parent: %s\n", i.Parent)
	}
	if i.Branch != "" {
		fmt.Fprintf(out, "branch: %s\n", i.Branch)
	}
	for _, l := range links {
		if l.Outgoing {
			fmt.Fprintf(out, "link: %s %s\n", l.Type, l.Issue)
		} else {
			fmt.Fprintf(out, "link: %s %s this issue\n", l.Issue, l.Type)
		}
	}
	fmt.Fprintf(out, "\n%s\n", i.Description)
	for _, c := range comments {
		fmt.Fprintf(out, "\n--- %s:\n%s\n", c.Who, c.Text)
	}
	return nil
}
