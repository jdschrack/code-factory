package agents

import "strings"

const (
	usedMemory = 1 << iota
	usedOther
)

// countTurnLocked counts LLM round trips and memory, design and other tool calls from one stream event.
// shortcut: Codex reports no round trips, so each finished command, tool call or message counts as one; agy counts none.
func (p *parseAccumulator) countTurnLocked(cli string, obj map[string]any) {
	typ, _ := obj["type"].(string)
	switch cli {
	case "codex":
		item, _ := obj["item"].(map[string]any)
		if typ != "item.completed" {
			return
		}
		switch item["type"] {
		case "command_execution":
			cmd, _ := item["command"].(string)
			p.tokens.turns++
			if p.countToolLocked("shell", cmd) == usedMemory {
				p.tokens.memoryOnly++
			}
		case "mcp_tool_call":
			server, _ := item["server"].(string)
			tool, _ := item["tool"].(string)
			p.tokens.turns++
			if p.countToolLocked("mcp__"+server+"__"+tool, "") == usedMemory {
				p.tokens.memoryOnly++
			}
		case "agent_message", "file_change":
			p.tokens.turns++
		}
	case "agy":
	default:
		msg, _ := obj["message"].(map[string]any)
		if typ != "assistant" || msg == nil {
			return
		}
		if p.turnKind == nil {
			p.turnKind = map[string]int{}
			if u, ok := msg["usage"].(map[string]any); ok {
				for _, k := range []string{"input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"} {
					n, _ := u[k].(float64)
					p.tokens.firstTurn += int64(n)
				}
			}
		}
		// One message arrives as one event per content block.
		id, _ := msg["id"].(string)
		before, seen := p.turnKind[id]
		if !seen || id == "" {
			p.tokens.turns++
		}
		kind := before
		blocks, _ := msg["content"].([]any)
		for _, raw := range blocks {
			if blk, ok := raw.(map[string]any); ok && blk["type"] == "tool_use" {
				name, _ := blk["name"].(string)
				input, _ := blk["input"].(map[string]any)
				cmd, _ := input["command"].(string)
				kind |= p.countToolLocked(name, cmd)
			}
		}
		p.turnKind[id] = kind
		if before == usedMemory && kind != usedMemory {
			p.tokens.memoryOnly--
		} else if before != usedMemory && kind == usedMemory {
			p.tokens.memoryOnly++
		}
	}
}

// countToolLocked tallies one tool call; a `factory memory` command counts like the MCP call it replaces.
func (p *parseAccumulator) countToolLocked(name, command string) int {
	mcp := strings.HasPrefix(name, "mcp__")
	short := name
	if mcp {
		short = strings.TrimPrefix(name, "mcp__")
	}
	switch {
	case strings.Contains(command, "factory memory ") || strings.HasPrefix(short, "memory_") ||
		(mcp && strings.Contains(short, "memory")):
		p.tokens.memoryCalls++
		return usedMemory
	case strings.HasPrefix(short, "design_") || (mcp && strings.Contains(short, "design")):
		p.tokens.designCalls++
	case mcp:
		p.tokens.otherCalls++
	}
	return usedOther
}
