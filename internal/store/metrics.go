package store

import (
	"fmt"
	"strconv"
	"strings"
	"time"
)

// RunMetrics is the per-run telemetry the memory benchmark compares between arms.
type RunMetrics struct {
	Arm                                                      string
	CacheWrite, Turns, MemoryOnlyTurns                       int64
	MemoryCalls, DesignCalls, OtherMCPCalls, FirstTurnTokens int64
}

func (s *Store) SetRunMetrics(runID int64, m RunMetrics) error {
	_, err := s.db.Exec(`UPDATE agent_runs SET arm = ?, cache_write_tokens = ?, turns = ?, memory_only_turns = ?,
		memory_calls = ?, design_calls = ?, other_mcp_calls = ?, first_turn_tokens = ? WHERE id = ?`,
		m.Arm, m.CacheWrite, m.Turns, m.MemoryOnlyTurns, m.MemoryCalls, m.DesignCalls, m.OtherMCPCalls, m.FirstTurnTokens, runID)
	return err
}

// RecordGateResult logs one real gate execution; replayed stored results are not executions.
func (s *Store) RecordGateResult(branch, slot, tree, arm string, passed bool) error {
	_, err := s.db.Exec(`INSERT INTO gate_results (branch, slot, tree, arm, passed, at) VALUES (?, ?, ?, ?, ?, ?)`,
		branch, slot, tree, arm, passed, Now())
	return err
}

// IssueMetrics totals one agent's runs on one issue in one arm. Gate fields are per issue and repeat on each agent's row.
type IssueMetrics struct {
	Issue, Arm, Agent                                        string
	Runs, Turns, Uncached, CacheRead, CacheWrite, Output     int64
	MemoryCalls, DesignCalls, OtherMCPCalls, MemoryOnlyTurns int64
	FreshSessions, FirstTurnTokens                           int64 // FirstTurnTokens sums over FreshSessions
	GateRan, GatePass, FirstTryPass, Done                    bool
	GateRetries                                              int64
	WallClockSec                                             float64
}

// Metrics groups every recorded run by issue (else channel), arm and agent.
func (s *Store) Metrics(doneStatus string) ([]IssueMetrics, error) {
	rows, err := s.db.Query(`
		SELECT COALESCE(c.name, ''), COALESCE(c.branch, ''), r.agent, r.arm, r.started_at, r.finished_at,
		       r.input_tokens, r.cached_tokens, r.cache_write_tokens, r.output_tokens, r.turns, r.memory_only_turns,
		       r.memory_calls, r.design_calls, r.other_mcp_calls, r.first_turn_tokens
		FROM agent_runs r LEFT JOIN channels c ON c.id = r.channel_id
		WHERE r.arm != '' ORDER BY r.id`)
	if err != nil {
		return nil, fmt.Errorf("metrics: %w", err)
	}
	defer rows.Close()

	var out []IssueMetrics
	index := map[[3]string]int{}
	branches := map[[2]string]map[string]bool{} // issue and arm to the branches it ran on
	for rows.Next() {
		var channel, branch, agent, arm, started, finished string
		var input, cached, write, output, turns, memOnly, mem, design, other, first int64
		if err := rows.Scan(&channel, &branch, &agent, &arm, &started, &finished, &input, &cached, &write, &output,
			&turns, &memOnly, &mem, &design, &other, &first); err != nil {
			return nil, fmt.Errorf("metrics: %w", err)
		}
		issue := issueOfChannel(channel)
		key := [3]string{issue, arm, agent}
		i, ok := index[key]
		if !ok {
			i, index[key] = len(out), len(out)
			out = append(out, IssueMetrics{Issue: issue, Arm: arm, Agent: agent})
		}
		m := &out[i]
		m.Runs++
		m.Turns += turns
		m.Uncached += max(0, input-cached-write)
		m.CacheRead += cached
		m.CacheWrite += write
		m.Output += output
		m.MemoryOnlyTurns += memOnly
		m.MemoryCalls += mem
		m.DesignCalls += design
		m.OtherMCPCalls += other
		if first > 0 {
			m.FreshSessions++
			m.FirstTurnTokens += first
		}
		const layout = "2006-01-02 15:04:05 MST"
		from, err1 := time.ParseInLocation(layout, started, time.Local)
		to, err2 := time.ParseInLocation(layout, finished, time.Local)
		if err1 == nil && err2 == nil {
			m.WallClockSec += to.Sub(from).Seconds()
		}
		ia := [2]string{issue, arm}
		if branches[ia] == nil {
			branches[ia] = map[string]bool{}
		}
		if branch != "" {
			branches[ia][branch] = true
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	rows.Close()

	for i := range out {
		m := &out[i]
		if issue, err := s.GetIssue(m.Issue); err == nil {
			m.Done = strings.EqualFold(issue.Status, doneStatus)
			if issue.Branch != "" {
				branches[[2]string{m.Issue, m.Arm}][issue.Branch] = true
			}
		}
		first, last := map[string]bool{}, map[string]bool{}
		for branch := range branches[[2]string{m.Issue, m.Arm}] {
			gates, err := s.db.Query(`SELECT slot, passed FROM gate_results WHERE branch = ? AND arm = ? ORDER BY id`, branch, m.Arm)
			if err != nil {
				return nil, fmt.Errorf("metrics gates: %w", err)
			}
			for gates.Next() {
				var slot string
				var passed bool
				if err := gates.Scan(&slot, &passed); err != nil {
					gates.Close()
					return nil, err
				}
				slot = branch + "/" + slot
				if _, seen := first[slot]; !seen {
					first[slot] = passed
				}
				last[slot] = passed
				if !passed {
					m.GateRetries++
				}
			}
			if err := gates.Close(); err != nil {
				return nil, err
			}
		}
		m.GateRan = len(first) > 0
		m.GatePass, m.FirstTryPass = m.GateRan, m.GateRan
		for slot := range first {
			m.FirstTryPass = m.FirstTryPass && first[slot]
			m.GatePass = m.GatePass && last[slot]
		}
	}
	return out, nil
}

// issueOfChannel reads the issue key a channel name starts with ("ex-1-payments" is EX-1), else keeps the name.
func issueOfChannel(name string) string {
	parts := strings.SplitN(name, "-", 3)
	if len(parts) >= 2 && parts[1] != "" && strings.Trim(parts[1], "0123456789") == "" {
		return strings.ToUpper(parts[0] + "-" + parts[1])
	}
	return name
}

// ManifestMaxChars caps one lean search response at about 600 tokens.
const ManifestMaxChars = 2400

// Manifest is the index-first form of search hits: one line each, with detail fetched by ID.
func Manifest(items []MemoryEvidence) string {
	if len(items) == 0 {
		return "no matches"
	}
	var b strings.Builder
	for i, m := range items {
		warn := "none"
		if m.SupersededBy != "" {
			warn = "superseded by " + m.SupersededBy
		}
		summary := []rune(strings.Join(strings.Fields(m.Summary), " "))
		if len(summary) > 100 {
			summary = append(summary[:97], '.', '.', '.')
		}
		line := fmt.Sprintf("[%s] %s (state=%s, warn=%s)\n", m.ID, string(summary), m.Status, warn)
		// Room is kept for the trailer below.
		if b.Len()+len(line) > ManifestMaxChars-80 {
			fmt.Fprintf(&b, "(%d more; narrow the query)\n", len(items)-i)
			break
		}
		b.WriteString(line)
	}
	return b.String()
}

// GateLogTail is the slice of a gate log shown when no range is asked for.
func GateLogTail(body string) string {
	lines := strings.Split(body, "\n")
	if len(lines) <= 40 {
		return body
	}
	return fmt.Sprintf("(last 40 of %d lines; ask for from:to to see others)\n%s", len(lines), strings.Join(lines[len(lines)-40:], "\n"))
}

// SliceLines returns lines from..to (1-based, inclusive) of text; spec is "40:80", "40:" or ":80".
func SliceLines(text, spec string) (string, error) {
	lines := strings.Split(text, "\n")
	from, to := 1, len(lines)
	a, b, ok := strings.Cut(spec, ":")
	bad := fmt.Errorf("lines %q: use from:to, for example 40:80", spec)
	if !ok {
		return "", bad
	}
	for _, p := range []struct {
		raw string
		n   *int
	}{{a, &from}, {b, &to}} {
		if p.raw == "" {
			continue
		}
		n, err := strconv.Atoi(p.raw)
		if err != nil || n < 1 {
			return "", bad
		}
		*p.n = n
	}
	to = min(to, len(lines))
	if from > to {
		return "", fmt.Errorf("lines %q: the text has %d lines", spec, len(lines))
	}
	return strings.Join(lines[from-1:to], "\n"), nil
}
