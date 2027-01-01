package agents

import (
	"os"
	"path/filepath"
	"strings"

	"github.com/jdschrack/code-factory/internal/store"
)

// ContextCost is the estimated static context one agent pays on a fresh session before doing any work.
type ContextCost struct {
	Agent                         AgentID
	UI                            bool
	Guide, Policies, Rules, Brief int
}

func (c ContextCost) Total() int { return c.Guide + c.Policies + c.Rules + c.Brief }

// EstimateTokens uses the usual four bytes per token.
// shortcut: an estimate for ranking; the turn1_context column of `factory metrics` holds what the model actually counted.
func EstimateTokens(s string) int { return (len(s) + 3) / 4 }

func fileTokens(path string) int {
	raw, _ := os.ReadFile(path)
	return EstimateTokens(string(raw))
}

// AuditContext prices each agent's guide, policies, standing rules and the largest brief it can be sent.
func AuditContext(root string) []ContextCost {
	m := &Manager{factoryRoot: root}
	var out []ContextCost
	for _, id := range AllAgents {
		meta := Registry[id]
		words := strings.Fields(strings.ToLower(meta.Role))
		c := ContextCost{Agent: id}
		for _, w := range words {
			c.UI = c.UI || strings.HasPrefix(w, "design") || w == "ui" || w == "ux"
		}
		rules, _ := m.sessionRules(meta, store.Channel{})
		c.Rules = EstimateTokens(rules)
		if meta.Guide != "" {
			c.Guide = fileTokens(filepath.Join(root, meta.Guide))
		}
		agentsFile := filepath.Join(root, "AGENTS.md")
		c.Policies = fileTokens(agentsFile)
		if MemoryMode() != ModeOff {
			c.Brief = (Memory.BriefMaxChars + 3) / 4
		}
		out = append(out, c)
	}
	return out
}
