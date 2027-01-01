package main

import (
	"encoding/csv"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"slices"
	"strconv"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/design"
	"github.com/jdschrack/code-factory/internal/memory"
	"github.com/jdschrack/code-factory/internal/store"
)

var metricColumns = []string{"issue_id", "arm", "agent_name", "runs", "turns", "input_tokens_uncached", "input_tokens_cache_read",
	"input_tokens_cache_write", "output_tokens", "memory_calls", "design_calls", "other_mcp_calls", "memory_only_turns",
	"turn1_context_tokens", "gate_pass", "gate_first_try", "gate_retries", "wall_clock_sec"}

func metricValues(m store.IssueMetrics) []any {
	var turn1, pass, first any = int64(0), "", ""
	if m.FreshSessions > 0 {
		turn1 = m.FirstTurnTokens / m.FreshSessions
	}
	if m.GateRan {
		pass, first = m.GatePass, m.FirstTryPass
	}
	return []any{m.Issue, m.Arm, m.Agent, m.Runs, m.Turns, m.Uncached, m.CacheRead, m.CacheWrite, m.Output,
		m.MemoryCalls, m.DesignCalls, m.OtherMCPCalls, m.MemoryOnlyTurns, turn1, pass, first, m.GateRetries, m.WallClockSec}
}

// runMetrics reads one or more databases, so each arm can keep its own factory directory.
func runMetrics(args []string, defaultDB string, out io.Writer) error {
	fs := flag.NewFlagSet("metrics", flag.ContinueOnError)
	format := fs.String("format", "csv", "csv or jsonl")
	summary := fs.Bool("summary", false, "Print the arm scorecard")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if *format != "csv" && *format != "jsonl" {
		return errors.New("--format must be csv or jsonl")
	}
	paths := fs.Args()
	if len(paths) == 0 {
		paths = []string{defaultDB}
	}
	var all []store.IssueMetrics
	for _, path := range paths {
		// Open would create an empty database for a mistyped path.
		if _, err := os.Stat(path); err != nil {
			return err
		}
		st, err := store.Open(path)
		if err != nil {
			return err
		}
		rows, err := st.Metrics(agents.Statuses[len(agents.Statuses)-1])
		st.Close()
		if err != nil {
			return fmt.Errorf("%s: %w", path, err)
		}
		all = append(all, rows...)
	}
	if *summary {
		writeScorecard(out, all)
		return nil
	}
	if *format == "jsonl" {
		enc := json.NewEncoder(out)
		for _, m := range all {
			row := map[string]any{}
			for i, v := range metricValues(m) {
				row[metricColumns[i]] = v
			}
			if err := enc.Encode(row); err != nil {
				return err
			}
		}
		return nil
	}
	w := csv.NewWriter(out)
	_ = w.Write(metricColumns)
	for _, m := range all {
		var rec []string
		for _, v := range metricValues(m) {
			rec = append(rec, fmt.Sprint(v))
		}
		_ = w.Write(rec)
	}
	w.Flush()
	return w.Error()
}

type armTotals struct {
	issues, done, gated, firstTry, turns, uncached, cacheRead, cacheWrite, output, fresh, turn1 int64
	weighted, wall, medianTurns                                                                 float64
}

func totals(rows []store.IssueMetrics, arm string) armTotals {
	var t armTotals
	perIssue := map[string]int64{}
	for _, m := range rows {
		if m.Arm != arm {
			continue
		}
		if _, seen := perIssue[m.Issue]; !seen {
			if m.Done {
				t.done++
			}
			if m.GateRan {
				t.gated++
				if m.FirstTryPass {
					t.firstTry++
				}
			}
		}
		perIssue[m.Issue] += m.Turns
		t.turns += m.Turns
		t.uncached += m.Uncached
		t.cacheRead += m.CacheRead
		t.cacheWrite += m.CacheWrite
		t.output += m.Output
		t.fresh += m.FreshSessions
		t.turn1 += m.FirstTurnTokens
		t.wall += m.WallClockSec
	}
	t.issues = int64(len(perIssue))
	var turns []int64
	for _, n := range perIssue {
		turns = append(turns, n)
	}
	slices.Sort(turns)
	if n := len(turns); n > 0 {
		t.medianTurns = float64(turns[(n-1)/2]+turns[n/2]) / 2
	}
	// Input-token equivalents at Anthropic's usual ratios: cache write 1.25, cache read 0.1, output 5.
	t.weighted = float64(t.uncached) + 1.25*float64(t.cacheWrite) + 0.1*float64(t.cacheRead) + 5*float64(t.output)
	return t
}

func writeScorecard(out io.Writer, rows []store.IssueMetrics) {
	a, b, c := totals(rows, "control"), totals(rows, "memory"), totals(rows, "lean-memory")
	fmt.Fprintln(out, "| Metric | Arm A (Control) | Arm B (Current Memory) | Arm C (Lean Memory) | Delta (C vs. A) |")
	fmt.Fprintln(out, "|---|---|---|---|---|")
	line := func(name string, value func(armTotals) (float64, bool)) {
		cells, values, have := [3]string{}, [3]float64{}, [3]bool{}
		for i, t := range []armTotals{a, b, c} {
			cells[i] = "-"
			if t.issues == 0 {
				continue
			}
			if v, ok := value(t); ok {
				cells[i], values[i], have[i] = strconv.FormatFloat(v, 'f', -1, 64), v, true
			}
		}
		delta := "-"
		if have[0] && have[2] {
			delta = fmt.Sprintf("%+g", values[2]-values[0])
			if values[0] != 0 {
				delta += fmt.Sprintf(" (%+.1f%%)", 100*(values[2]-values[0])/values[0])
			}
		}
		fmt.Fprintf(out, "| %s | %s | %s | %s | %s |\n", name, cells[0], cells[1], cells[2], delta)
	}
	whole := func(name string, value func(armTotals) float64) {
		line(name, func(t armTotals) (float64, bool) { return float64(int64(value(t) + 0.5)), true })
	}
	whole("Issues run", func(t armTotals) float64 { return float64(t.issues) })
	whole("Total Issues Completed", func(t armTotals) float64 { return float64(t.done) })
	line("First-Try Gate Pass Rate (%)", func(t armTotals) (float64, bool) {
		if t.gated == 0 {
			return 0, false
		}
		return float64(1000*t.firstTry/t.gated) / 10, true
	})
	whole("Total LLM Turns", func(t armTotals) float64 { return float64(t.turns) })
	line("Median Turns per Issue", func(t armTotals) (float64, bool) { return t.medianTurns, true })
	whole("Uncached Input Tokens", func(t armTotals) float64 { return float64(t.uncached) })
	whole("Cache-Read Input Tokens", func(t armTotals) float64 { return float64(t.cacheRead) })
	whole("Cache-Write Input Tokens", func(t armTotals) float64 { return float64(t.cacheWrite) })
	whole("Output Tokens", func(t armTotals) float64 { return float64(t.output) })
	whole("Weighted Token Cost", func(t armTotals) float64 { return t.weighted })
	line("Avg Turn-1 Context (tokens)", func(t armTotals) (float64, bool) {
		if t.fresh == 0 {
			return 0, false
		}
		return float64(t.turn1 / t.fresh), true
	})
	whole("Total Wall-Clock Time (s)", func(t armTotals) float64 { return t.wall })
}

// contextBudget is the playbook's red flag for a non-UI agent's static first turn.
const contextBudget = 4000

func runAudit(files []string, root string, out io.Writer) error {
	fmt.Fprintf(out, "memory mode %s; estimated tokens\n", agents.MemoryMode())
	fmt.Fprintf(out, "%-10s %7s %9s %7s %9s %7s\n", "agent", "guide", "policies", "rules", "brief-max", "total")
	for _, c := range agents.AuditContext(root) {
		flag := ""
		if !c.UI && c.Total() > contextBudget {
			flag = fmt.Sprintf("  RED: over %d", contextBudget)
		}
		fmt.Fprintf(out, "%-10s %7d %9d %7d %9d %7d%s\n", c.Agent, c.Guide, c.Policies, c.Rules, c.Brief, c.Total(), flag)
	}
	fmt.Fprintln(out, "\nMCP tool schemas, paid only if an agent's CLI mounts the server (factory mounts none):")
	fmt.Fprintf(out, "  memory-mcp %d\n  design-mcp %d\n", agents.EstimateTokens(string(memory.ToolSchemas())), agents.EstimateTokens(string(design.ToolSchemas())))
	for _, path := range files {
		raw, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "%7d  %s\n", agents.EstimateTokens(string(raw)), path)
	}
	return nil
}
