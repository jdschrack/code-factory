package agents

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
)

type AgentID string

const ConfigFile = "factory.json"

type Repo struct {
	Slot  string `json:"slot"`
	Path  string `json:"path"`
	Gates string `json:"gates"`
}

type MemoryConfig struct {
	CacheTTLSeconds  int `json:"cache_ttl_seconds"`
	ResetInputTokens int `json:"reset_input_tokens"`
	BriefMaxItems    int `json:"brief_max_items"`
	BriefMaxChars    int `json:"brief_max_chars"`
}

func DefaultMemoryConfig() MemoryConfig {
	return MemoryConfig{
		CacheTTLSeconds:  300,
		ResetInputTokens: 40000,
		BriefMaxItems:    8,
		BriefMaxChars:    4800,
	}
}

type AgentSpec struct {
	ID          string   `json:"id"`
	CLI         string   `json:"cli"`
	Role        string   `json:"role"`
	Guide       string   `json:"guide"`
	Models      []string `json:"models"`
	HandOff     string   `json:"hand_off"`
	Aliases     []string `json:"aliases"`
	SeesChanges bool     `json:"sees_changes"`
	Can         []string `json:"can"`
	MemoryKinds []string `json:"memory_kinds"`
}

type Config struct {
	Project  string        `json:"project"`
	Sponsor  string        `json:"sponsor"`
	IssueKey string        `json:"issue_key"`
	Statuses []string      `json:"statuses"`
	Repos    []Repo        `json:"repos"`
	Agents   []AgentSpec   `json:"agents"`
	Memory   *MemoryConfig `json:"memory,omitempty"`
}

type AgentMeta struct {
	ID          AgentID  `json:"id"`
	Display     string   `json:"display"`
	Role        string   `json:"role"`
	PermBadge   string   `json:"perm_badge"`
	CLI         string   `json:"cli"`
	Guide       string   `json:"guide"`
	HandOff     string   `json:"-"`
	SeesChanges bool     `json:"-"`
	Can         []string `json:"-"`
	MemoryKinds []string `json:"-"`
}

var (
	Project   = "Factory"
	Sponsor   = "the sponsor"
	IssueKey  = "FAC"
	Statuses  = []string{"Backlog", "To Do", "In Progress", "In Review", "Done"}
	Repos     []Repo
	Memory    = DefaultMemoryConfig()
	AllAgents []AgentID
	Registry  = map[AgentID]AgentMeta{}
	Models    = map[AgentID][]string{}
	aliases   = map[string]AgentID{}
	mentionRe = regexp.MustCompile(`$^`)
)

var (
	idRe  = regexp.MustCompile(`^[a-z][a-z0-9]*$`)
	keyRe = regexp.MustCompile(`^[A-Z][A-Z0-9]*$`)
	clis  = []string{"agy", "claude", "codex"}
)

func LoadConfig(root string) (Config, error) {
	var cfg Config
	raw, err := os.ReadFile(filepath.Join(root, ConfigFile))
	if err != nil {
		return cfg, fmt.Errorf("read %s (run `factory init` in the project's factory directory): %w", ConfigFile, err)
	}
	if err := json.Unmarshal(raw, &cfg); err != nil {
		return cfg, fmt.Errorf("parse %s: %w", ConfigFile, err)
	}
	return cfg, nil
}

func Use(cfg Config) error {
	var problems []error
	registry, models, names := map[AgentID]AgentMeta{}, map[AgentID][]string{}, map[string]AgentID{}
	var order []AgentID
	for _, a := range cfg.Agents {
		id := AgentID(a.ID)
		if !idRe.MatchString(a.ID) || a.ID == "all" {
			problems = append(problems, fmt.Errorf("agent id %q must be lowercase letters and digits, and not \"all\"", a.ID))
			continue
		}
		if !slices.Contains(clis, a.CLI) {
			problems = append(problems, fmt.Errorf("agent %s: cli %q must be one of %s", a.ID, a.CLI, strings.Join(clis, ", ")))
		}
		for _, name := range append([]string{a.ID}, a.Aliases...) {
			if _, taken := names[name]; taken || !idRe.MatchString(name) || name == "all" {
				problems = append(problems, fmt.Errorf("agent %s: name %q is invalid or already used", a.ID, name))
			}
			names[name] = id
		}
		badge := "auto-approve"
		if a.CLI == "codex" {
			badge = "unsandboxed"
		}
		registry[id] = AgentMeta{ID: id, Display: strings.ToUpper(a.ID), Role: a.Role, PermBadge: badge, CLI: a.CLI,
			Guide: a.Guide, HandOff: a.HandOff, SeesChanges: a.SeesChanges, Can: a.Can, MemoryKinds: a.MemoryKinds}
		models[id] = a.Models
		order = append(order, id)
	}
	if len(order) == 0 {
		problems = append(problems, errors.New("no agents configured"))
	}
	slots := map[string]bool{}
	for _, r := range cfg.Repos {
		if !idRe.MatchString(r.Slot) || slots[r.Slot] || r.Path == "" {
			problems = append(problems, fmt.Errorf("repo slot %q must be unique lowercase letters and digits with a path", r.Slot))
		}
		slots[r.Slot] = true
	}
	if cfg.IssueKey != "" && !keyRe.MatchString(cfg.IssueKey) {
		problems = append(problems, fmt.Errorf("issue_key %q must be uppercase letters and digits", cfg.IssueKey))
	}
	if err := errors.Join(problems...); err != nil {
		return err
	}

	AllAgents, Registry, Models, aliases, Repos = order, registry, models, names, cfg.Repos
	Project, Sponsor, IssueKey = orDefault(cfg.Project, "Factory"), orDefault(cfg.Sponsor, "the sponsor"), orDefault(cfg.IssueKey, "FAC")
	mem := DefaultMemoryConfig()
	if cfg.Memory != nil {
		if cfg.Memory.CacheTTLSeconds != 0 {
			mem.CacheTTLSeconds = cfg.Memory.CacheTTLSeconds
		}
		if cfg.Memory.ResetInputTokens != 0 {
			mem.ResetInputTokens = cfg.Memory.ResetInputTokens
		}
		if cfg.Memory.BriefMaxItems > 0 {
			mem.BriefMaxItems = cfg.Memory.BriefMaxItems
		}
		if cfg.Memory.BriefMaxChars > 0 {
			mem.BriefMaxChars = cfg.Memory.BriefMaxChars
		}
	}
	Memory = mem
	if len(cfg.Statuses) > 0 {
		Statuses = cfg.Statuses
	}
	all := slices.Sorted(func(yield func(string) bool) {
		for name := range names {
			if !yield(name) {
				return
			}
		}
	})
	mentionRe = regexp.MustCompile(`(?i)(?:^|[^a-zA-Z0-9._-])@(` + strings.Join(append(all, "all"), "|") + `)\b`)
	return nil
}

func orDefault(v, fallback string) string {
	if strings.TrimSpace(v) == "" {
		return fallback
	}
	return v
}

func Slots() []string {
	out := make([]string, len(Repos))
	for i, r := range Repos {
		out[i] = r.Slot
	}
	return out
}

func (m AgentMeta) Binary() string {
	if v := strings.TrimSpace(os.Getenv("FACTORY_" + strings.ToUpper(string(m.ID)) + "_BIN")); v != "" {
		return v
	}
	return m.CLI
}

func (m AgentMeta) Allows(action string) bool {
	return slices.Contains(m.Can, action) || slices.Contains(m.Can, "*")
}

// AllowsMemory checks an agent's governance rights over memory operations and scopes.
func (m AgentMeta) AllowsMemory(action, scope, createdBy string) bool {
	if m.Allows("*") || m.Allows("memory:*") {
		return true
	}
	switch action {
	case "query", "show", "reinforce", "state":
		return true
	case "record":
		if m.Allows("memory:readonly") {
			return false
		}
		if scope == "project" {
			return m.Allows("memory:project") || m.Allows("create")
		}
		return true
	case "supersede":
		if m.Allows("memory:supersede") || m.Allows("create") || m.Allows("set") {
			return true
		}
		return createdBy != "" && strings.EqualFold(createdBy, m.Display)
	case "archive", "quarantine", "activate":
		return m.Allows("memory:quarantine") || m.Allows("memory:lifecycle") || m.Allows("create")
	default:
		return m.Allows("memory:" + action)
	}
}

// DefaultRoleMemoryKinds infers memory kind affinity when memory_kinds is unset in factory.json.
func (m AgentMeta) DefaultRoleMemoryKinds() []string {
	if len(m.MemoryKinds) > 0 {
		return m.MemoryKinds
	}
	role := strings.ToLower(m.Role + " " + string(m.ID))
	switch {
	case strings.Contains(role, "review") || strings.Contains(role, "security") || strings.Contains(role, "qa") || strings.Contains(role, "sre"):
		return []string{"ruling", "decision", "pitfall"}
	case strings.Contains(role, "plan") || strings.Contains(role, "product") || strings.Contains(role, "arch"):
		return []string{"decision", "ruling"}
	default:
		return []string{"reuse", "pitfall", "ruling"}
	}
}

func ParseAgentID(raw string) (AgentID, bool) {
	id, ok := aliases[strings.ToLower(strings.TrimSpace(strings.TrimPrefix(raw, "@")))]
	return id, ok
}

// Inline backticks do wake: agents habitually write handles as `@name`. Fenced blocks are quoted output and do not.
var codeRe = regexp.MustCompile("(?s)```.*?```")

// ParseMentions returns the mentioned agents in order; an agent's own @all and self-mentions are ignored.
func ParseMentions(body string, isHuman bool, sender AgentID) []AgentID {
	matches := mentionRe.FindAllStringSubmatch(codeRe.ReplaceAllString(body, " "), -1)
	seen := make(map[AgentID]bool, len(AllAgents))
	var out []AgentID

	add := func(id AgentID) {
		if !isHuman && id == sender {
			return
		}
		if !seen[id] {
			seen[id] = true
			out = append(out, id)
		}
	}

	for _, m := range matches {
		token := strings.ToLower(m[1])
		if token == "all" {
			if !isHuman {
				continue
			}
			for _, id := range AllAgents {
				add(id)
			}
			continue
		}
		if id, ok := ParseAgentID(token); ok {
			add(id)
		}
	}
	return out
}
