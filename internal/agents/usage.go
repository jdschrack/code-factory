package agents

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Usage returns a short plain-text summary of an agent's subscription limits.
// None of these calls spend model tokens.
func Usage(ctx context.Context, id AgentID) (string, error) {
	meta := Registry[id]
	bin := meta.Binary()
	protocol := meta.EffectiveProtocol()
	for _, owner := range AllAgents {
		if owner == id {
			break
		}
		if Registry[owner].CLI == meta.CLI {
			return sharedUsage(ctx, owner)
		}
	}
	switch protocol {
	case "claude":
		out, err := exec.CommandContext(ctx, bin, "-p", "/usage").Output()
		if err != nil {
			return "", err
		}
		limits, _, _ := strings.Cut(string(out), "\nWhat's contributing") // the rest is usage advice
		return strings.TrimSpace(limits), nil
	case "agy":
		out, err := exec.CommandContext(ctx, bin, "--output-format", "json", "-p", "/usage").Output()
		if err != nil {
			return "", err
		}
		return parseAgyUsage(out)
	case "codex":
		return codexUsage()
	default:
		return "Usage limits are not reported for custom CLI \"" + meta.CLI + "\".", nil
	}
}

// sharedUsage reports the owner's limits for an agent that runs on the owner's CLI subscription.
func sharedUsage(ctx context.Context, owner AgentID) (string, error) {
	text, err := Usage(ctx, owner)
	if err != nil {
		return "", err
	}
	return text + "\nShared with " + Registry[owner].Display + ".", nil
}

// Limit is one subscription window from a Usage summary.
type Limit struct {
	Label string  `json:"label"`
	Used  float64 `json:"used"` // percent of the window spent, 0 to 100
	Note  string  `json:"note"` // for example "resets Dec 4, 12am"
}

var limitRe = regexp.MustCompile(`^(.+?):\s*(\d+(?:\.\d+)?)%( used)?(?:\s*·\s*(.*))?$`)

// ParseLimits splits a Usage summary into its percentage windows and its other lines.
// A percentage not marked "used" is the share remaining, which is how agy reports it.
func ParseLimits(text string) (limits []Limit, notes []string) {
	for _, line := range strings.Split(text, "\n") {
		line = strings.TrimSpace(line)
		m := limitRe.FindStringSubmatch(line)
		switch {
		case line == "":
		case m == nil:
			notes = append(notes, line)
		default:
			used, _ := strconv.ParseFloat(m[2], 64)
			if m[3] == "" {
				used = 100 - used
			}
			limits = append(limits, Limit{Label: strings.TrimSuffix(m[1], " Remaining"), Used: max(0, min(100, used)), Note: m[4]})
		}
	}
	return limits, notes
}

// parseAgyUsage formats agy's tab-separated rows: group, limit name, percent left, reset time.
func parseAgyUsage(out []byte) (string, error) {
	var res struct {
		Response string `json:"response"`
	}
	if err := json.Unmarshal(out, &res); err != nil {
		return "", fmt.Errorf("agy /usage: %w", err)
	}
	var lines []string
	for _, row := range strings.Split(strings.TrimSpace(res.Response), "\n") {
		f := strings.Split(row, "\t")
		if len(f) < 4 {
			lines = append(lines, row)
			continue
		}
		line := fmt.Sprintf("%s · %s: %s", f[0], f[1], f[2])
		// agy reports the Unix epoch for a window that has not started yet.
		if t, err := time.Parse(time.RFC3339, f[3]); err == nil && t.Year() > 1970 {
			line += " · resets " + t.Local().Format("Jan 2, 3:04pm")
		}
		lines = append(lines, line)
	}
	return strings.Join(lines, "\n"), nil
}

// codexUsage reads the limits Codex recorded in its most recently written session file.
// shortcut: only as fresh as the last codex turn; switch to the codex app-server if live numbers are needed.
func codexUsage() (string, error) {
	home := os.Getenv("CODEX_HOME")
	if home == "" {
		userHome, err := os.UserHomeDir()
		if err != nil {
			return "", err
		}
		home = filepath.Join(userHome, ".codex")
	}
	files, _ := filepath.Glob(filepath.Join(home, "sessions", "*", "*", "*", "rollout-*.jsonl"))
	var newest string
	var newestAt time.Time
	for _, f := range files {
		if info, err := os.Stat(f); err == nil && info.ModTime().After(newestAt) {
			newest, newestAt = f, info.ModTime()
		}
	}
	if newest == "" {
		return "", errors.New("no codex sessions found yet; wake @codex once")
	}
	raw, err := os.ReadFile(newest)
	if err != nil {
		return "", err
	}
	text, err := parseCodexUsage(raw)
	if err != nil {
		return "", err
	}
	return text + "\nas of last codex turn, " + newestAt.Local().Format("Jan 2, 3:04pm"), nil
}

// parseCodexUsage formats the last rate_limits record in a Codex rollout file.
func parseCodexUsage(rollout []byte) (string, error) {
	type window struct {
		UsedPercent   float64 `json:"used_percent"`
		WindowMinutes int     `json:"window_minutes"`
		ResetsAt      int64   `json:"resets_at"`
	}
	var ev struct {
		Payload struct {
			RateLimits *struct {
				Primary   *window `json:"primary"`
				Secondary *window `json:"secondary"`
				PlanType  string  `json:"plan_type"`
			} `json:"rate_limits"`
		} `json:"payload"`
	}
	lines := strings.Split(strings.TrimSpace(string(rollout)), "\n")
	for i := len(lines) - 1; i >= 0; i-- {
		if !strings.Contains(lines[i], `"rate_limits"`) || json.Unmarshal([]byte(lines[i]), &ev) != nil || ev.Payload.RateLimits == nil {
			continue
		}
		rl := ev.Payload.RateLimits
		out := []string{"Plan: " + rl.PlanType}
		for _, w := range []*window{rl.Primary, rl.Secondary} {
			if w == nil {
				continue
			}
			span := fmt.Sprintf("%dh", w.WindowMinutes/60)
			if w.WindowMinutes%1440 == 0 {
				span = fmt.Sprintf("%dd", w.WindowMinutes/1440)
			}
			out = append(out, fmt.Sprintf("%s window: %.0f%% used · resets %s", span, w.UsedPercent, time.Unix(w.ResetsAt, 0).Format("Jan 2, 3:04pm")))
		}
		return strings.Join(out, "\n"), nil
	}
	return "", errors.New("the last codex session recorded no limits; wake @codex once")
}
