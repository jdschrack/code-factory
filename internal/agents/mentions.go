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
	"sync"
)

type AgentID string

const ConfigFile = "factory.json"

type Repo struct {
	Slot  string `json:"slot"`
	Path  string `json:"path"`
	Gates string `json:"gates"`
}

type MemoryConfig struct {
	Mode             string `json:"mode,omitempty"` // off, full (default) or lean
	CacheTTLSeconds  int    `json:"cache_ttl_seconds"`
	ResetInputTokens int    `json:"reset_input_tokens"`
	BriefMaxItems    int    `json:"brief_max_items"`
	BriefMaxChars    int    `json:"brief_max_chars"`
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
	Binary      string   `json:"binary,omitempty"`
	CLIAgent    string   `json:"cli_agent,omitempty"`
	Role        string   `json:"role"`
	Guide       string   `json:"guide,omitempty"`
	Models      []string `json:"models,omitempty"`
	HandOff     string   `json:"hand_off,omitempty"`
	Aliases     []string `json:"aliases,omitempty"`
	SeesChanges bool     `json:"sees_changes,omitempty"`
	Can         []string `json:"can,omitempty"`
	MemoryKinds []string `json:"memory_kinds,omitempty"`
}

type Config struct {
	Project  string        `json:"project"`
	Sponsor  string        `json:"sponsor"`
	IssueKey string        `json:"issue_key"`
	Statuses []string      `json:"statuses,omitempty"`
	CLIs     []CLISpec     `json:"clis,omitempty"`
	Repos    []Repo        `json:"repos"`
	Agents   []AgentSpec   `json:"agents"`
	Memory   *MemoryConfig `json:"memory,omitempty"`
}

type AgentMeta struct {
	ID             AgentID  `json:"id"`
	Display        string   `json:"display"`
	Role           string   `json:"role"`
	PermBadge      string   `json:"perm_badge"`
	CLI            string   `json:"cli"`
	Protocol       string   `json:"protocol"`
	BinaryOverride string   `json:"binary,omitempty"`
	CLIAgent       string   `json:"cli_agent,omitempty"`
	Guide          string   `json:"guide"`
	HandOff        string   `json:"-"`
	SeesChanges    bool     `json:"-"`
	Can            []string `json:"-"`
	MemoryKinds    []string `json:"-"`
}

var (
	configMu    sync.RWMutex
	activeCfg   Config
	Project     = "Factory"
	Sponsor     = "the sponsor"
	IssueKey    = "FAC"
	Statuses    = []string{"Backlog", "To Do", "In Progress", "In Review", "Done"}
	Repos       []Repo
	Memory      = DefaultMemoryConfig()
	CLIRegistry = map[string]CLISpec{}
	AllAgents   []AgentID
	Registry    = map[AgentID]AgentMeta{}
	Models      = map[AgentID][]string{}
	aliases     = map[string]AgentID{}
	mentionRe   = regexp.MustCompile(`$^`)
)

var (
	idRe    = regexp.MustCompile(`^[a-z][a-z0-9]*$`)
	cliIDRe = regexp.MustCompile(`^[a-z][a-z0-9-]*$`)
	keyRe   = regexp.MustCompile(`^[A-Z][A-Z0-9]*$`)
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

// ValidateConfig checks cfg without mutating active package state.
func ValidateConfig(cfg Config) error {
	_, _, _, _, _, err := compileConfig(cfg)
	return err
}

func compileConfig(cfg Config) (
	cliReg map[string]CLISpec,
	order []AgentID,
	registry map[AgentID]AgentMeta,
	models map[AgentID][]string,
	names map[string]AgentID,
	err error,
) {
	cliReg, problems := resolveCLIRegistry(cfg.CLIs)
	registry, models, names = map[AgentID]AgentMeta{}, map[AgentID][]string{}, map[string]AgentID{}
	cliNames := make([]string, 0, len(cliReg))
	for k := range cliReg {
		cliNames = append(cliNames, k)
	}
	slices.Sort(cliNames)

	for _, a := range cfg.Agents {
		id := AgentID(a.ID)
		if !idRe.MatchString(a.ID) || a.ID == "all" {
			problems = append(problems, fmt.Errorf("agent id %q must be lowercase letters and digits, and not \"all\"", a.ID))
			continue
		}
		cliSpec, ok := cliReg[a.CLI]
		if !ok {
			problems = append(problems, fmt.Errorf("agent %s: cli %q must be one of %s", a.ID, a.CLI, strings.Join(cliNames, ", ")))
		}
		if a.Guide != "" {
			if _, gerr := ValidateLocalPath(a.Guide); gerr != nil {
				problems = append(problems, fmt.Errorf("agent %s: guide %w", a.ID, gerr))
			}
		}
		for _, name := range append([]string{a.ID}, a.Aliases...) {
			if _, taken := names[name]; taken || !idRe.MatchString(name) || name == "all" {
				problems = append(problems, fmt.Errorf("agent %s: name %q is invalid or already used", a.ID, name))
			}
			names[name] = id
		}
		badge := "auto-approve"
		if cliSpec.Protocol == "codex" {
			badge = "unsandboxed"
		} else if cliSpec.Protocol == "generic" {
			badge = "custom cli"
		}
		registry[id] = AgentMeta{
			ID:             id,
			Display:        strings.ToUpper(a.ID),
			Role:           a.Role,
			PermBadge:      badge,
			CLI:            a.CLI,
			Protocol:       cliSpec.Protocol,
			BinaryOverride: strings.TrimSpace(a.Binary),
			CLIAgent:       strings.TrimSpace(a.CLIAgent),
			Guide:          a.Guide,
			HandOff:        a.HandOff,
			SeesChanges:    a.SeesChanges,
			Can:            slices.Clone(a.Can),
			MemoryKinds:    slices.Clone(a.MemoryKinds),
		}
		models[id] = cleanStrings(a.Models)
		order = append(order, id)
	}
	if cfg.Memory != nil {
		if err := checkMode("memory.mode", cfg.Memory.Mode); err != nil {
			problems = append(problems, err)
		}
	}
	if err := checkMode(ModeEnv, os.Getenv(ModeEnv)); err != nil {
		problems = append(problems, err)
	}
	if len(order) == 0 {
		problems = append(problems, errors.New("no agents configured"))
	}
	slots := map[string]bool{}
	for _, r := range cfg.Repos {
		if !idRe.MatchString(r.Slot) || slots[r.Slot] || strings.TrimSpace(r.Path) == "" {
			problems = append(problems, fmt.Errorf("repo slot %q must be unique lowercase letters and digits with a path", r.Slot))
		}
		slots[r.Slot] = true
	}
	if cfg.IssueKey != "" && !keyRe.MatchString(cfg.IssueKey) {
		problems = append(problems, fmt.Errorf("issue_key %q must be uppercase letters and digits", cfg.IssueKey))
	}
	if len(cfg.Statuses) > 0 {
		seenStatus := map[string]bool{}
		for _, s := range cfg.Statuses {
			s = strings.TrimSpace(s)
			if s == "" || seenStatus[strings.ToLower(s)] {
				problems = append(problems, fmt.Errorf("status %q must be non-empty and unique", s))
			}
			seenStatus[strings.ToLower(s)] = true
		}
	}
	err = errors.Join(problems...)
	return
}

func Use(cfg Config) error {
	cliReg, order, registry, models, names, err := compileConfig(cfg)
	if err != nil {
		return err
	}

	mem := DefaultMemoryConfig()
	if cfg.Memory != nil {
		mem.Mode = cfg.Memory.Mode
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
	statuses := []string{"Backlog", "To Do", "In Progress", "In Review", "Done"}
	if len(cfg.Statuses) > 0 {
		statuses = cleanStrings(cfg.Statuses)
	}
	all := slices.Sorted(func(yield func(string) bool) {
		for name := range names {
			if !yield(name) {
				return
			}
		}
	})
	re := regexp.MustCompile(`(?i)(?:^|[^a-zA-Z0-9._-])@(` + strings.Join(append(all, "all"), "|") + `)\b`)

	normCfg := Config{
		Project:  orDefault(cfg.Project, "Factory"),
		Sponsor:  orDefault(cfg.Sponsor, "the sponsor"),
		IssueKey: orDefault(cfg.IssueKey, "FAC"),
		Statuses: slices.Clone(statuses),
		CLIs:     slices.Clone(cfg.CLIs),
		Repos:    slices.Clone(cfg.Repos),
		Agents:   slices.Clone(cfg.Agents),
		Memory:   &mem,
	}

	configMu.Lock()
	activeCfg = normCfg
	CLIRegistry = cliReg
	AllAgents, Registry, Models, aliases, Repos = order, registry, models, names, slices.Clone(cfg.Repos)
	Project, Sponsor, IssueKey = normCfg.Project, normCfg.Sponsor, normCfg.IssueKey
	Memory = mem
	Statuses = statuses
	mentionRe = re
	configMu.Unlock()
	return nil
}

// CurrentConfig returns a snapshot of the active factory configuration.
func CurrentConfig() Config {
	configMu.RLock()
	defer configMu.RUnlock()
	out := activeCfg
	out.Statuses = slices.Clone(activeCfg.Statuses)
	out.CLIs = make([]CLISpec, len(activeCfg.CLIs))
	for i, c := range activeCfg.CLIs {
		c.Args = slices.Clone(c.Args)
		c.Models = slices.Clone(c.Models)
		out.CLIs[i] = c
	}
	out.Repos = slices.Clone(activeCfg.Repos)
	out.Agents = make([]AgentSpec, len(activeCfg.Agents))
	for i, a := range activeCfg.Agents {
		a.Models = slices.Clone(a.Models)
		a.Aliases = slices.Clone(a.Aliases)
		a.Can = slices.Clone(a.Can)
		a.MemoryKinds = slices.Clone(a.MemoryKinds)
		out.Agents[i] = a
	}
	if activeCfg.Memory != nil {
		m := *activeCfg.Memory
		out.Memory = &m
	} else {
		m := Memory
		out.Memory = &m
	}
	return out
}

// CLISpecFor returns the resolved CLI spec for a CLI ID.
func CLISpecFor(id string) (CLISpec, bool) {
	configMu.RLock()
	defer configMu.RUnlock()
	s, ok := CLIRegistry[id]
	return s, ok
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
	if strings.TrimSpace(m.BinaryOverride) != "" {
		return strings.TrimSpace(m.BinaryOverride)
	}
	if spec, ok := CLISpecFor(m.CLI); ok && strings.TrimSpace(spec.Binary) != "" {
		return strings.TrimSpace(spec.Binary)
	}
	return m.CLI
}

func (m AgentMeta) EffectiveProtocol() string {
	if m.Protocol != "" {
		return m.Protocol
	}
	if spec, ok := CLISpecFor(m.CLI); ok && spec.Protocol != "" {
		return spec.Protocol
	}
	return defaultProtocolFor(m.CLI)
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
