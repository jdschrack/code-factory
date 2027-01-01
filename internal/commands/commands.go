// Package commands holds the slash commands and channel mutations behind the chat box and the web API.
package commands

import (
	"errors"
	"fmt"
	"strconv"
	"strings"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

var (
	ErrGeneralChannel = errors.New("#general cannot be closed")
	ErrAgentsRunning  = errors.New("agents are working in this channel — /stop them before closing it")
	ErrMaxHops        = fmt.Errorf("max_hops must be 0..%d", agents.MaxHopsLimit)
	ErrUnknownAgent   = errors.New("no agent with that name; use a name from the Agents screen, or all")
)

// Result tells a UI what a slash command did and what to refresh.
type Result struct {
	Message        string `json:"message"`
	IsError        bool   `json:"is_error"`
	ChannelID      int64  `json:"channel_id"` // channel to switch to; 0 = stay
	OpenHelp       bool   `json:"open_help"`
	ReloadChannels bool   `json:"reload_channels"`
	ReloadMessages bool   `json:"reload_messages"`
}

func notify(mgr *agents.Manager, channelID int64) {
	mgr.Notify(agents.Event{Kind: agents.EventChannelsChanged, ChannelID: channelID})
}

// NewChannel creates or reopens a channel.
func NewChannel(st *store.Store, mgr *agents.Manager, name, branch string) (store.Channel, error) {
	ch, err := st.EnsureChannel(name, branch)
	if err != nil {
		return store.Channel{}, err
	}
	notify(mgr, ch.ID)
	return ch, nil
}

// SetBranch binds a channel to a branch; "", "none" and "clear" unbind it. It returns the stored value.
func SetBranch(st *store.Store, mgr *agents.Manager, channelID int64, branch string) (string, error) {
	branch = strings.TrimSpace(branch)
	if branch == "none" || branch == "clear" {
		branch = ""
	}
	if err := st.SetChannelBranch(channelID, branch); err != nil {
		return "", err
	}
	notify(mgr, channelID)
	return branch, nil
}

// Close deletes a channel's temp files and archives it; its history is kept.
func Close(st *store.Store, mgr *agents.Manager, ch store.Channel) error {
	if ch.ID == 0 || ch.Name == "general" {
		return ErrGeneralChannel
	}
	// A wake still running or queued for this channel would lose its branch binding.
	if mgr.Busy(ch.ID) {
		return ErrAgentsRunning
	}
	// Before archiving, so a failed delete leaves the channel open to retry.
	if err := mgr.RemoveTempDir(ch.ID); err != nil {
		return fmt.Errorf("remove temp files: %w", err)
	}
	if err := st.ArchiveChannel(ch.ID); err != nil {
		return err
	}
	notify(mgr, ch.ID)
	return nil
}

// SetRelay updates auto-relay.
func SetRelay(mgr *agents.Manager, enabled bool, maxHops int) error {
	if maxHops < 0 || maxHops > agents.MaxHopsLimit {
		return ErrMaxHops
	}
	mgr.SetRelayConfig(enabled, maxHops)
	notify(mgr, 0)
	return nil
}

// Reset clears saved CLI session IDs in a channel for one agent or all; it returns the resolved target.
func Reset(st *store.Store, channelID int64, target string) (string, error) {
	target = strings.ToLower(strings.TrimSpace(target))
	if target == "" {
		target = "all"
	}
	if target != "all" {
		id, ok := agents.ParseAgentID(target)
		if !ok {
			return "", ErrUnknownAgent
		}
		target = string(id)
	}
	return target, st.ResetSessions(channelID, target)
}

func onOff(b bool) string {
	if b {
		return "on"
	}
	return "off"
}

func branchLabel(b string) string {
	if b == "" {
		return "none"
	}
	return b
}

func fail(msg string) Result { return Result{Message: msg, IsError: true} }

// Execute runs one slash command typed in channel ch.
func Execute(st *store.Store, mgr *agents.Manager, ch store.Channel, raw string) Result {
	fields := strings.Fields(raw)
	if len(fields) == 0 {
		return Result{}
	}
	cmd, args := strings.ToLower(fields[0]), fields[1:]

	switch cmd {
	case "/help":
		return Result{OpenHelp: true}

	case "/new":
		if len(args) < 1 {
			return fail("usage: /new <channel-name> [branch]")
		}
		branch := ""
		if len(args) > 1 {
			branch = args[1]
		}
		created, err := NewChannel(st, mgr, args[0], branch)
		if err != nil {
			return fail(err.Error())
		}
		return Result{Message: "Switched to #" + created.Name, ChannelID: created.ID, ReloadChannels: true, ReloadMessages: true}

	case "/branch":
		if ch.ID == 0 {
			return Result{}
		}
		if len(args) < 1 {
			return Result{Message: fmt.Sprintf("Current branch for #%s: %s", ch.Name, branchLabel(ch.Branch))}
		}
		branch, err := SetBranch(st, mgr, ch.ID, args[0])
		if err != nil {
			return fail(err.Error())
		}
		return Result{Message: fmt.Sprintf("#%s branch -> %s", ch.Name, branchLabel(branch)), ReloadChannels: true}

	case "/relay":
		on, hops := mgr.RelayConfig()
		if len(args) == 0 {
			return Result{Message: fmt.Sprintf("Auto-relay is %s (max_hops=%d)", onOff(on), hops)}
		}
		switch strings.ToLower(args[0]) {
		case "on":
			on = true
		case "off":
			on = false
		default:
			return fail("usage: /relay on|off [max_hops]")
		}
		if len(args) > 1 {
			parsed, err := strconv.Atoi(args[1])
			if err != nil {
				return fail(ErrMaxHops.Error())
			}
			hops = parsed
		}
		if err := SetRelay(mgr, on, hops); err != nil {
			return fail(err.Error())
		}
		return Result{Message: fmt.Sprintf("Auto-relay %s (max_hops=%d)", onOff(on), hops)}

	case "/stop":
		target := "all"
		if len(args) > 0 {
			target = strings.ToLower(args[0])
		}
		if target == "all" {
			return Result{Message: fmt.Sprintf("Canceled %d active agent(s) in this channel.", mgr.CancelAll(ch.ID))}
		}
		id, ok := agents.ParseAgentID(target)
		if !ok {
			return fail("usage: /stop [agent|all]")
		}
		if mgr.Cancel(id, ch.ID) {
			return Result{Message: fmt.Sprintf("Canceled @%s in this channel.", id)}
		}
		return Result{Message: fmt.Sprintf("@%s is idle in this channel.", id)}

	case "/close":
		if err := Close(st, mgr, ch); err != nil {
			return fail(err.Error())
		}
		return Result{
			Message:        fmt.Sprintf("Archived #%s (temp files removed, history kept; /new %s reopens it)", ch.Name, ch.Name),
			ReloadChannels: true, ReloadMessages: true,
		}

	case "/reset":
		if ch.ID == 0 {
			return Result{}
		}
		target := ""
		if len(args) > 0 {
			target = args[0]
		}
		target, err := Reset(st, ch.ID, target)
		if errors.Is(err, ErrUnknownAgent) {
			return fail("usage: /reset [agent|all]")
		}
		if err != nil {
			return fail(err.Error())
		}
		return Result{Message: fmt.Sprintf("Reset %s session(s) in #%s.", target, ch.Name)}
	}
	return fail(fmt.Sprintf("Unknown command %q — run /help", cmd))
}
