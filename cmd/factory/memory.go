package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

const memoryUsage = `factory memory query [terms...] [--scope <scope>] [--kind <kind>] [--obj-type <memory|artifact>] [--path <prefix>] [--as-of <RFC3339|unix>] [--history] [--limit 20] [--json]
factory memory show <MEM-ID> [--lines <from:to>] [--as-of <RFC3339|unix>] [--history] [--json]
factory memory record --kind <reuse|ruling|pitfall|decision> --scope <project|repo:slot|issue:key|channel:name> [--path <prefix>] [--title <title>] [--summary <summary>] [--visibility <shared|restricted|private>] [--mode <strict|bounded|eventual>] [--channel <name>] [--msg <id>] [--issue <key>] [--commit <sha>] [body... | stdin]
factory memory update <MEM-ID> [--reason <text>] [--title <title>] [--summary <summary>] [--visibility <shared|restricted|private>] [--mode <strict|bounded|eventual>] [new body... | stdin]
factory memory supersede <MEM-ID> [--reason <text>] [--title <title>] [--summary <summary>] [--scope <scope>] [--kind <kind>] [--path <prefix>] [body... | stdin]
factory memory compress <MEM-ID-1> <MEM-ID-2> [more...] [--title <title>] [--reason <text>] [--body <text>]
factory memory decay [--days 30]
factory memory lifecycle <MEM-ID> <reinforce|archive|quarantine|activate> [--reason <text>]
factory memory share <MEM-ID|scope> --grantee <agent:id|*> [--permission <read|write|supersede>] [--reason <text>]
factory memory revoke <GR-ID> [--reason <text>]
factory memory purge <MEM-ID> [--reason <text>]
factory memory grants [target_id] [--json]
factory memory state [--channel <name>] [--issue <key>] [--goal <text>] [--stage <text>] [--add-finding <text>] [--clear-findings] [--add-decision <text>] [--json]
factory memory status [--json]
factory memory project [--limit 200]
factory memory rebuild [--canonical]
factory memory export [file.jsonl]
factory memory import [file.jsonl]
`

func parseAsOf(raw string) (int64, error) {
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
	return 0, fmt.Errorf("invalid --as-of %q: use RFC3339 timestamp or unix seconds", raw)
}

func memoryActor(action, scope, createdBy string) (string, error) {
	name := os.Getenv("FACTORY_AGENT")
	if name == "" {
		return agents.Sponsor, nil
	}
	id, ok := agents.ParseAgentID(name)
	if !ok {
		return "", fmt.Errorf("FACTORY_AGENT=%q is not an agent in %s", name, agents.ConfigFile)
	}
	meta := agents.Registry[id]
	if meta.AllowsMemory(action, scope, createdBy) {
		return meta.Display, nil
	}
	return "", fmt.Errorf("%s may not run memory %s (scope=%q); ask %s or a teammate with that right", id, action, scope, agents.Sponsor)
}

func callerActorForRead() string {
	name := os.Getenv("FACTORY_AGENT")
	if name == "" {
		return ""
	}
	if id, ok := agents.ParseAgentID(name); ok {
		return agents.Registry[id].Display
	}
	return name
}

func runMemory(args []string, defaultDB string, out io.Writer) error {
	if len(args) == 0 || args[0] == "help" || args[0] == "-h" || args[0] == "--help" {
		fmt.Fprint(out, memoryUsage)
		return nil
	}
	cmd := args[0]
	if agents.MemoryMode() == agents.ModeOff && os.Getenv("FACTORY_AGENT") != "" {
		return errors.New("memory is disabled in this run; record what others need on the issue")
	}
	fs := flag.NewFlagSet("memory "+cmd, flag.ContinueOnError)
	dbPath := fs.String("db", defaultDB, "SQLite database path")
	scope := fs.String("scope", "", "Scope (project, repo:<slot>, issue:<key>, channel:<name>, agent:<id>)")
	kind := fs.String("kind", "", "Kind (reuse, ruling, pitfall, decision, gate_log, diff, trace)")
	objType := fs.String("obj-type", "", "Object type (memory or artifact)")
	pathPrefix := fs.String("path", "", "Optional path prefix within a repo")
	title := fs.String("title", "", "Short title")
	summary := fs.String("summary", "", "One-line summary for briefs")
	bodyFlag := fs.String("body", "", "Body text (used by compress)")
	reason := fs.String("reason", "", "Reason for update, supersede, compress, grant, or lifecycle change")
	visibility := fs.String("visibility", "", "Visibility (shared, restricted, private)")
	mode := fs.String("mode", "", "Write consistency mode (strict, bounded, eventual)")
	asOfRaw := fs.String("as-of", "", "Temporal point-in-time query (RFC3339 or unix seconds)")
	grantee := fs.String("grantee", "", "Grant recipient (e.g. agent:builder or *)")
	permission := fs.String("permission", "read", "Grant permission (read, write, supersede)")
	days := fs.Int("days", 30, "Stale age threshold in days for decay")
	canonical := fs.Bool("canonical", false, "Rebuild canonical tables from memory_events log")
	channelName := fs.String("channel", os.Getenv("FACTORY_CHANNEL"), "Source channel name")
	msgID := fs.Int64("msg", 0, "Source chat message ID")
	issue := fs.String("issue", "", "Related issue key")
	commit := fs.String("commit", "", "Related commit SHA")
	goal := fs.String("goal", "", "Work state goal")
	stage := fs.String("stage", "", "Work state stage")
	addFinding := fs.String("add-finding", "", "Append an open finding to work state")
	clearFindings := fs.Bool("clear-findings", false, "Clear open findings in work state")
	addDecision := fs.String("add-decision", "", "Append a decision to work state")
	history := fs.Bool("history", false, "Include superseded/archived items or version history")
	limit := fs.Int("limit", 20, "Max results")
	asJSON := fs.Bool("json", false, "Print JSON")
	lineRange := fs.String("lines", "", "Show only body lines from:to")
	if err := fs.Parse(args[1:]); err != nil {
		return err
	}
	rest := fs.Args()

	st, err := store.Open(*dbPath)
	if err != nil {
		return err
	}
	defer st.Close()

	resolveChannelID := func(name string) int64 {
		name = strings.TrimSpace(name)
		if name == "" {
			return 0
		}
		if ch, err := st.GetChannel(name); err == nil {
			return ch.ID
		}
		return 0
	}
	runID, _ := strconv.ParseInt(os.Getenv("FACTORY_RUN_ID"), 10, 64)

	switch cmd {
	case "query", "list":
		if _, err := memoryActor("query", "", ""); err != nil {
			return err
		}
		asOf, err := parseAsOf(*asOfRaw)
		if err != nil {
			return err
		}
		q := store.MemoryQuery{
			Query:          strings.TrimSpace(strings.Join(rest, " ")),
			ObjType:        *objType,
			PathPrefix:     *pathPrefix,
			Actor:          callerActorForRead(),
			AsOfUnix:       asOf,
			IncludeHistory: *history,
			Limit:          *limit,
		}
		if *scope != "" {
			sc, err := store.ValidateMemoryScope(*scope)
			if err != nil {
				return err
			}
			q.Scopes = []string{sc}
		}
		if *kind != "" {
			q.Kinds = []string{*kind}
		}
		items, err := st.QueryMemories(q)
		if err != nil {
			return err
		}
		if agents.MemoryMode() == agents.ModeLean && os.Getenv("FACTORY_AGENT") != "" {
			fmt.Fprint(out, store.Manifest(items))
			return nil
		}
		if *asJSON {
			return json.NewEncoder(out).Encode(items)
		}
		for _, m := range items {
			pathNote := ""
			if m.PathPrefix != "" {
				pathNote = " path=" + m.PathPrefix
			}
			traceNote := ""
			if m.Trace != nil && m.Trace.Plane != "" && m.Trace.Plane != "canonical" {
				traceNote = " [" + m.Trace.Plane + "]"
			}
			cite := m.Provenance.Citation()
			if cite != "" {
				cite = " (" + cite + ")"
			}
			fmt.Fprintf(out, "%-7s %-8s %-14s %-10s %s%s%s%s\n", m.ID, m.Kind, m.Scope, m.Status, m.Summary, pathNote, traceNote, cite)
		}
		return nil

	case "show":
		if _, err := memoryActor("show", "", ""); err != nil {
			return err
		}
		if len(rest) < 1 {
			return errors.New("usage: factory memory show <MEM-ID> [--lines <from:to>] [--as-of <RFC3339|unix>] [--history] [--json]")
		}
		asOf, err := parseAsOf(*asOfRaw)
		if err != nil {
			return err
		}
		ev, err := st.GetMemoryAt(rest[0], callerActorForRead(), *history, asOf)
		if err != nil {
			return err
		}
		if *lineRange != "" {
			part, err := store.SliceLines(ev.Body, *lineRange)
			if err != nil {
				return err
			}
			fmt.Fprintln(out, part)
			return nil
		}
		if ev.Kind == "gate_log" && agents.MemoryMode() == agents.ModeLean && os.Getenv("FACTORY_AGENT") != "" {
			ev.Body = store.GateLogTail(ev.Body)
		}
		if *asJSON {
			return json.NewEncoder(out).Encode(ev)
		}
		fmt.Fprintf(out, "%s  %s\nkind: %s  type: %s  scope: %s  status: %s  visibility: %s  version: %d  reinforced: %d\n",
			ev.ID, ev.Title, ev.Kind, ev.ObjType, ev.Scope, ev.Status, ev.Visibility, ev.Version, ev.ReinforceCount)
		if ev.PathPrefix != "" {
			fmt.Fprintf(out, "path: %s\n", ev.PathPrefix)
		}
		if cite := ev.Provenance.Citation(); cite != "" {
			fmt.Fprintf(out, "source: %s (by %s at %s)\n", cite, ev.CreatedBy, ev.CreatedAt)
		}
		if ev.Policy != nil {
			fmt.Fprintf(out, "policy: %s (allowed=%v)\n", ev.Policy.Reason, ev.Policy.Allowed)
		}
		if ev.Trace != nil {
			fmt.Fprintf(out, "trace: plane=%s lag=%d hydrated=v%d\n", ev.Trace.Plane, ev.Trace.ProjectionLag, ev.Trace.HydratedVersion)
		}
		if len(ev.Supersedes) > 0 {
			fmt.Fprintf(out, "supersedes: %s\n", strings.Join(ev.Supersedes, ", "))
		}
		if ev.SupersededBy != "" {
			fmt.Fprintf(out, "superseded_by: %s\n", ev.SupersededBy)
		}
		fmt.Fprintf(out, "\n%s\n", ev.Body)
		if len(ev.Versions) > 0 {
			fmt.Fprintln(out, "\nVersions:")
			for _, v := range ev.Versions {
				fmt.Fprintf(out, "- v%d by %s (%s): %s\n", v.Version, v.Actor, v.CreatedAt, v.Summary)
			}
		}
		return nil

	case "record":
		sc, err := store.ValidateMemoryScope(*scope)
		if err != nil {
			return err
		}
		who, err := memoryActor("record", sc, "")
		if err != nil {
			return err
		}
		body, _ := readBody(rest)
		ev, err := st.RecordMemory(store.MemoryInput{
			ObjType:    *objType,
			Kind:       *kind,
			Scope:      sc,
			PathPrefix: *pathPrefix,
			Title:      *title,
			Summary:    *summary,
			Body:       body,
			Actor:      who,
			Visibility: *visibility,
			WriteMode:  *mode,
			ChannelID:  resolveChannelID(*channelName),
			MessageID:  *msgID,
			RunID:      runID,
			IssueKey:   *issue,
			CommitSHA:  *commit,
		})
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "%s recorded (%s %s): %s\n", ev.ID, ev.Kind, ev.Scope, ev.Summary)
		return nil

	case "update":
		if len(rest) < 1 {
			return errors.New("usage: factory memory update <MEM-ID> [--reason <text>] [new body... | stdin]")
		}
		old, err := st.GetMemory(rest[0], false)
		if err != nil {
			return err
		}
		who, err := memoryActor("supersede", old.Scope, old.CreatedBy)
		if err != nil {
			return err
		}
		body, _ := readBody(rest[1:])
		ev, err := st.UpdateMemory(old.ID, store.MemoryInput{
			Kind:       *kind,
			Scope:      *scope,
			PathPrefix: *pathPrefix,
			Title:      *title,
			Summary:    *summary,
			Body:       body,
			Actor:      who,
			Visibility: *visibility,
			WriteMode:  *mode,
			ChannelID:  resolveChannelID(*channelName),
			MessageID:  *msgID,
			RunID:      runID,
			IssueKey:   *issue,
			CommitSHA:  *commit,
		}, *reason)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "%s updated to v%d: %s\n", ev.ID, ev.Version, ev.Summary)
		return nil

	case "supersede":
		if len(rest) < 1 {
			return errors.New("usage: factory memory supersede <MEM-ID> [--reason <text>] [new body... | stdin]")
		}
		old, err := st.GetMemory(rest[0], false)
		if err != nil {
			return err
		}
		targetScope := old.Scope
		if *scope != "" {
			if targetScope, err = store.ValidateMemoryScope(*scope); err != nil {
				return err
			}
		}
		who, err := memoryActor("supersede", targetScope, old.CreatedBy)
		if err != nil {
			return err
		}
		body, _ := readBody(rest[1:])
		ev, err := st.SupersedeMemory(old.ID, store.MemoryInput{
			Kind:       *kind,
			Scope:      targetScope,
			PathPrefix: *pathPrefix,
			Title:      *title,
			Summary:    *summary,
			Body:       body,
			Actor:      who,
			Visibility: *visibility,
			WriteMode:  *mode,
			ChannelID:  resolveChannelID(*channelName),
			MessageID:  *msgID,
			RunID:      runID,
			IssueKey:   *issue,
			CommitSHA:  *commit,
		}, *reason)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "%s supersedes %s: %s\n", ev.ID, old.ID, ev.Summary)
		return nil

	case "compress":
		if len(rest) < 2 {
			return errors.New("usage: factory memory compress <MEM-1> <MEM-2> [more...] [--title <title>] [--reason <text>] [--body <text>]")
		}
		who, err := memoryActor("supersede", *scope, "")
		if err != nil {
			return err
		}
		ev, err := st.CompressMemories(rest, store.MemoryInput{
			Kind:       *kind,
			Scope:      *scope,
			PathPrefix: *pathPrefix,
			Title:      *title,
			Summary:    *summary,
			Body:       *bodyFlag,
			Actor:      who,
			Visibility: *visibility,
			ChannelID:  resolveChannelID(*channelName),
			RunID:      runID,
			IssueKey:   *issue,
		}, *reason)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "%s compressed from %s: %s\n", ev.ID, strings.Join(rest, ", "), ev.Summary)
		return nil

	case "decay":
		who, err := memoryActor("archive", "", "")
		if err != nil {
			return err
		}
		archived, err := st.DecayMemories(*days, who)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "decayed %d stale memories (>%d days unreinforced)\n", len(archived), *days)
		return nil

	case "lifecycle":
		if len(rest) < 2 {
			return errors.New("usage: factory memory lifecycle <MEM-ID> <reinforce|archive|quarantine|activate> [--reason <text>]")
		}
		id, action := rest[0], strings.ToLower(strings.TrimSpace(rest[1]))
		cur, err := st.GetMemory(id, false)
		if err != nil {
			return err
		}
		who, err := memoryActor(action, cur.Scope, cur.CreatedBy)
		if err != nil {
			return err
		}
		updated, err := st.SetMemoryLifecycle(cur.ID, action, who, *reason)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "%s %s -> status=%s reinforced=%d\n", updated.ID, action, updated.Status, updated.ReinforceCount)
		return nil

	case "share":
		if len(rest) < 1 || strings.TrimSpace(*grantee) == "" {
			return errors.New("usage: factory memory share <MEM-ID|scope> --grantee <agent:id|*> [--permission read|write|supersede] [--reason <text>]")
		}
		target := strings.TrimSpace(rest[0])
		targetType := "object"
		createdBy := ""
		if target == "project" || strings.Contains(target, ":") {
			targetType = "scope"
		} else if cur, err := st.GetMemory(target, false); err == nil {
			createdBy = cur.Owner
		}
		who, err := memoryActor("supersede", target, createdBy)
		if err != nil {
			return err
		}
		g, err := st.GrantAccess(store.GrantInput{
			TargetType: targetType,
			TargetID:   target,
			Grantee:    *grantee,
			Permission: *permission,
			GrantedBy:  who,
			Reason:     *reason,
		})
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "%s granted %s on %s %s to %s\n", g.ID, g.Permission, g.TargetType, g.TargetID, g.Grantee)
		return nil

	case "revoke":
		if len(rest) < 1 {
			return errors.New("usage: factory memory revoke <GR-ID> [--reason <text>]")
		}
		who, err := memoryActor("supersede", "", "")
		if err != nil {
			return err
		}
		if err := st.RevokeGrant(rest[0], who, *reason); err != nil {
			return err
		}
		fmt.Fprintf(out, "%s revoked\n", strings.ToUpper(rest[0]))
		return nil

	case "grants":
		target := ""
		if len(rest) > 0 {
			target = rest[0]
		}
		grants, err := st.ListGrants(target)
		if err != nil {
			return err
		}
		if *asJSON {
			return json.NewEncoder(out).Encode(grants)
		}
		for _, g := range grants {
			state := "active"
			if g.Revoked {
				state = "revoked"
			}
			fmt.Fprintf(out, "%-6s %-7s %-12s %-14s %-9s %-8s by %s\n", g.ID, g.TargetType, g.TargetID, g.Grantee, g.Permission, state, g.GrantedBy)
		}
		return nil

	case "purge":
		if os.Getenv("FACTORY_AGENT") != "" {
			return fmt.Errorf("only %s at the terminal may hard-purge a memory", agents.Sponsor)
		}
		if len(rest) < 1 {
			return errors.New("usage: factory memory purge <MEM-ID> [--reason <text>]")
		}
		if err := st.PurgeMemory(rest[0], agents.Sponsor, *reason); err != nil {
			return err
		}
		fmt.Fprintf(out, "%s purged\n", strings.ToUpper(rest[0]))
		return nil

	case "status":
		lag, err := st.ProjectionLag()
		if err != nil {
			return err
		}
		if *asJSON {
			return json.NewEncoder(out).Encode(lag)
		}
		fmt.Fprintf(out, "latest_event=%d fts_watermark=%d (lag=%d) vector_watermark=%d (lag=%d)\n",
			lag.LatestEventID, lag.FTSLastEventID, lag.FTSLag, lag.VectorLastEventID, lag.VectorLag)
		return nil

	case "project":
		n, err := st.ProjectPending(*limit)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "projected %d pending objects\n", n)
		return nil

	case "state":
		who, err := memoryActor("state", "", "")
		if err != nil {
			return err
		}
		name := *channelName
		if name == "" && *issue == "" {
			name = os.Getenv("FACTORY_CHANNEL")
		}
		chID := resolveChannelID(name)
		if chID == 0 && *issue != "" {
			chID, _, _ = st.ChannelIDByIssue(*issue)
		}
		if chID == 0 {
			if ch, err := st.GetChannel("general"); err == nil {
				chID = ch.ID
			}
		}
		if chID == 0 {
			return errors.New("specify --channel <name> or --issue <key>")
		}
		mutating := *goal != "" || *stage != "" || *addFinding != "" || *clearFindings || *addDecision != "" || *issue != ""
		if !mutating {
			ws, ok, err := st.GetWorkState(chID)
			if err != nil {
				return err
			}
			if !ok {
				fmt.Fprintln(out, "(no work state recorded)")
				return nil
			}
			if *asJSON {
				return json.NewEncoder(out).Encode(ws)
			}
			fmt.Fprintf(out, "channel_id=%d issue=%s branch=%s stage=%s\n", ws.ChannelID, ws.IssueKey, ws.Branch, ws.Stage)
			if ws.Goal != "" {
				fmt.Fprintf(out, "goal: %s\n", ws.Goal)
			}
			if ws.LastGateSummary != "" {
				fmt.Fprintf(out, "gates: %s\n", ws.LastGateSummary)
			}
			if len(ws.OpenFindings) > 0 {
				fmt.Fprintf(out, "open_findings: %s\n", strings.Join(ws.OpenFindings, "; "))
			}
			if len(ws.DecisionsMade) > 0 {
				fmt.Fprintf(out, "decisions: %s\n", strings.Join(ws.DecisionsMade, "; "))
			}
			return nil
		}
		cur, _, err := st.GetWorkState(chID)
		if err != nil {
			return err
		}
		patch := store.WorkState{
			ChannelID: chID,
			IssueKey:  *issue,
			Stage:     *stage,
			Goal:      *goal,
		}
		if *clearFindings {
			patch.OpenFindings = []string{}
		} else if *addFinding != "" {
			patch.OpenFindings = append(append([]string{}, cur.OpenFindings...), *addFinding)
		}
		if *addDecision != "" {
			patch.DecisionsMade = append(append([]string{}, cur.DecisionsMade...), *addDecision)
		}
		ws, err := st.UpsertWorkState(patch, who, "state_update", *msgID, runID)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "work state updated for channel %d (stage=%s findings=%d decisions=%d)\n",
			ws.ChannelID, ws.Stage, len(ws.OpenFindings), len(ws.DecisionsMade))
		return nil

	case "rebuild":
		if _, err := memoryActor("rebuild", "", ""); err != nil {
			return err
		}
		if *canonical {
			events, active, err := st.RebuildCanonicalFromEvents()
			if err != nil {
				return err
			}
			fmt.Fprintf(out, "replayed %d events -> %d active entries in canonical + derived indexes\n", events, active)
			return nil
		}
		n, err := st.RebuildMemoryIndex()
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "rebuilt FTS5 + semantic vector indexes: %d active entries\n", n)
		return nil

	case "export":
		if _, err := memoryActor("export", "", ""); err != nil {
			return err
		}
		dst := out
		if len(rest) > 0 {
			f, err := os.Create(rest[0])
			if err != nil {
				return err
			}
			defer f.Close()
			dst = f
		}
		n, err := st.ExportMemories(dst)
		if err != nil {
			return err
		}
		if len(rest) > 0 {
			fmt.Fprintf(out, "exported %d memories to %s\n", n, rest[0])
		}
		return nil

	case "import":
		who, err := memoryActor("import", "", "")
		if err != nil {
			return err
		}
		var src io.Reader = os.Stdin
		if len(rest) > 0 {
			f, err := os.Open(rest[0])
			if err != nil {
				return err
			}
			defer f.Close()
			src = f
		}
		n, err := st.ImportMemories(src, who)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "imported %d new active memories\n", n)
		return nil

	default:
		return fmt.Errorf("unknown memory command %q; run `factory memory help`", cmd)
	}
}
