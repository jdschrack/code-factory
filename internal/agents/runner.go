package agents

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/jdschrack/code-factory/internal/store"
)

// RunState describes the live runtime state of an agent worker.
type RunState string

const (
	StateIdle    RunState = "idle"
	StateRunning RunState = "running"
	StateError   RunState = "error"
)

// ActivityEntry is a single live log line kept in an agent's ring buffer.
type ActivityEntry struct {
	Timestamp string `json:"timestamp"`
	Channel   string `json:"channel"`
	Text      string `json:"text"`
}

// Snapshot is an immutable point-in-time view of an agent worker for the UI.
type Snapshot struct {
	Agent         AgentID         `json:"agent"`
	State         RunState        `json:"state"`
	ChannelName   string          `json:"channel_name"`
	CurrentAction string          `json:"current_action"`
	QueueLen      int             `json:"queue_len"`
	SessionID     string          `json:"session_id"`
	StartedAt     time.Time       `json:"started_at"`
	LastError     string          `json:"last_error"`
	Model         string          `json:"model"`
	Activities    []ActivityEntry `json:"activities"`
}

// EventKind identifies notifications emitted from background workers to the UI.
type EventKind int

const (
	EventSnapshot EventKind = iota
	EventMessagePosted
	// EventChannelsChanged covers channel create/archive, branch binding and relay config edits.
	EventChannelsChanged
	// EventMemoryChanged fires when canonical memory objects or work state change.
	EventMemoryChanged
	// EventDesignChanged fires whenever a studio design document, block library, or comment changes.
	EventDesignChanged
	// EventConfigChanged fires whenever factory.json or agent instructions are updated live.
	EventConfigChanged
)

// String is the SSE event name for the kind.
func (k EventKind) String() string {
	return [...]string{"snapshot", "message", "channels", "memory", "design", "config"}[k]
}

// Event notifies the UI of worker progress or newly persisted messages.
type Event struct {
	Kind      EventKind `json:"kind"`
	Agent     AgentID   `json:"agent"`
	ChannelID int64     `json:"channel_id"`
}

type wakeTask struct {
	ChannelID    int64
	TriggerMsgID int64
	Hop          int
}

// lane is one agent's work in one channel: its own queue and worker, so channels never wait on each other.
type lane struct {
	agent   AgentID
	channel int64
}

type activeRun struct {
	channelName string
	action      string
	startedAt   time.Time
	cancel      context.CancelFunc
}

type agentWorkerState struct {
	mu         sync.Mutex
	runs       map[int64]*activeRun
	failed     bool
	sessionID  string
	lastError  string
	activities []ActivityEntry
}

const maxActivityEntries = 200

// Auto-relay hop depth: the default, and the most /relay accepts.
const (
	DefaultMaxHops = 40
	MaxHopsLimit   = 200
)

// Hand-offs posted within this window reach the agent as one turn, so it replies and hands off once instead of once per mention.
// shortcut: a fixed wait, not a reset-on-new-message debounce; upgrade if hand-offs to one agent often land further apart than this.
var relaySettle = 5 * time.Second

// Manager coordinates one FIFO worker goroutine per agent and channel, and auto-relay.
type Manager struct {
	store       *store.Store
	factoryRoot string

	rootCtx    context.Context
	rootCancel context.CancelFunc
	wg         sync.WaitGroup

	laneMu  sync.Mutex
	queues  map[lane]chan wakeTask
	workers map[AgentID]*agentWorkerState

	cfgMu        sync.RWMutex
	relayEnabled bool
	maxHops      int
	models       map[AgentID]string

	rulesMu   sync.Mutex
	rulesSent map[string]string
	stateSent map[string]string // work state each session was last shown, guarded by rulesMu

	events chan Event

	subMu   sync.Mutex
	subs    map[uint64]chan Event
	nextSub uint64
}

// NewManager constructs the manager; a worker starts the first time an agent is woken in a channel.
func NewManager(st *store.Store, factoryRoot string) *Manager {
	ctx, cancel := context.WithCancel(context.Background())
	m := &Manager{
		store:        st,
		factoryRoot:  factoryRoot,
		rootCtx:      ctx,
		rootCancel:   cancel,
		queues:       map[lane]chan wakeTask{},
		workers:      make(map[AgentID]*agentWorkerState, len(AllAgents)),
		relayEnabled: true,
		maxHops:      DefaultMaxHops,
		models:       make(map[AgentID]string, len(Models)),
		rulesSent:    map[string]string{},
		stateSent:    map[string]string{},
		events:       make(chan Event, 256),
	}

	if v, _ := st.Setting("relay_enabled"); v != "" {
		m.relayEnabled = v == "true"
	}
	if n, err := strconv.Atoi(first(st.Setting("max_hops"))); err == nil && n >= 0 && n <= MaxHopsLimit {
		m.maxHops = n
	}
	for id, choices := range Models {
		if len(choices) == 0 {
			continue
		}
		m.models[id] = choices[0]
		if v, _ := st.Setting("model." + string(id)); slices.Contains(choices, v) {
			m.models[id] = v
		}
	}
	for _, id := range AllAgents {
		m.workers[id] = &agentWorkerState{runs: map[int64]*activeRun{}}
	}
	return m
}

// Events returns a read-only channel of UI update notifications.
func (m *Manager) Events() <-chan Event {
	return m.events
}

// Subscribe registers an extra event listener (a browser tab, an SSE reconnect); call the returned func to stop.
func (m *Manager) Subscribe() (<-chan Event, func()) {
	ch := make(chan Event, 256)
	m.subMu.Lock()
	if m.subs == nil {
		m.subs = map[uint64]chan Event{}
	}
	m.nextSub++
	id := m.nextSub
	m.subs[id] = ch
	m.subMu.Unlock()
	return ch, func() {
		m.subMu.Lock()
		if _, ok := m.subs[id]; ok {
			delete(m.subs, id)
			close(ch)
		}
		m.subMu.Unlock()
	}
}

// Notify tells every connected UI about a change made outside the workers (a slash command, a web request).
func (m *Manager) Notify(ev Event) {
	m.emit(ev)
}

// emit never blocks a worker: a listener with a full buffer misses the event and catches up on its 1s poll.
func (m *Manager) emit(ev Event) {
	select {
	case m.events <- ev:
	default:
	}
	m.subMu.Lock()
	for _, ch := range m.subs {
		select {
		case ch <- ev:
		default:
		}
	}
	m.subMu.Unlock()
}

// RelayConfig returns whether auto-relay is enabled and the maximum hop depth.
func (m *Manager) RelayConfig() (bool, int) {
	m.cfgMu.RLock()
	defer m.cfgMu.RUnlock()
	return m.relayEnabled, m.maxHops
}

// SetRelayConfig updates auto-relay behavior.
func (m *Manager) SetRelayConfig(enabled bool, maxHops int) {
	m.cfgMu.Lock()
	defer m.cfgMu.Unlock()
	m.relayEnabled = enabled
	if maxHops >= 0 {
		m.maxHops = maxHops
	}
	_ = m.store.SetSetting("relay_enabled", strconv.FormatBool(enabled))
	_ = m.store.SetSetting("max_hops", strconv.Itoa(m.maxHops))
}

func first(value string, _ error) string { return value }

// Model returns the model the agent's next run uses; "" means its CLI decides.
func (m *Manager) Model(id AgentID) string {
	m.cfgMu.RLock()
	defer m.cfgMu.RUnlock()
	return m.models[id]
}

// SetModel selects one of Models[id] for the agent's next run.
func (m *Manager) SetModel(id AgentID, model string) error {
	if !slices.Contains(Models[id], model) {
		return fmt.Errorf("model for %s must be one of: %s", id, fallbackList(Models[id]))
	}
	m.cfgMu.Lock()
	m.models[id] = model
	m.cfgMu.Unlock()
	_ = m.store.SetSetting("model."+string(id), model)
	m.Notify(Event{Kind: EventSnapshot})
	return nil
}

func fallbackList(choices []string) string {
	if len(choices) == 0 {
		return "(none — this agent chooses its own model)"
	}
	return strings.Join(choices, ", ")
}

// queue returns the lane's queue, starting its worker on first use.
// shortcut: a lane's goroutine lives until shutdown, one per agent and channel ever woken; reap idle lanes if channels reach the thousands.
func (m *Manager) queue(l lane) chan wakeTask {
	m.laneMu.Lock()
	defer m.laneMu.Unlock()
	q, ok := m.queues[l]
	if !ok {
		q = make(chan wakeTask, 32)
		m.queues[l] = q
		if m.rootCtx.Err() == nil {
			m.wg.Add(1)
			go m.runWorker(l, q)
		}
	}
	return q
}

// queued counts, and with drop discards, the wakes waiting in matching lanes.
func (m *Manager) queued(match func(lane) bool, drop bool) int {
	m.laneMu.Lock()
	defer m.laneMu.Unlock()
	n := 0
	for l, q := range m.queues {
		if !match(l) {
			continue
		}
		n += len(q)
		for drop && len(q) > 0 {
			select {
			case <-q:
			default:
			}
		}
	}
	return n
}

// worker returns the worker state for id, lazily creating it if needed (e.g. after live config reload).
func (m *Manager) worker(id AgentID) *agentWorkerState {
	m.laneMu.Lock()
	defer m.laneMu.Unlock()
	w, ok := m.workers[id]
	if !ok {
		w = &agentWorkerState{runs: map[int64]*activeRun{}}
		m.workers[id] = w
	}
	return w
}

// ErrAgentBusy is returned when a config reload attempts to remove an agent that is currently running.
var ErrAgentBusy = errors.New("agent is currently running")

// ReloadConfig validates and applies a new factory configuration live without restarting the coordinator.
func (m *Manager) ReloadConfig(cfg Config) error {
	if err := ValidateConfig(cfg); err != nil {
		return err
	}
	nextIDs := make(map[AgentID]bool, len(cfg.Agents))
	for _, a := range cfg.Agents {
		nextIDs[AgentID(a.ID)] = true
	}

	m.laneMu.Lock()
	for id, w := range m.workers {
		if nextIDs[id] {
			continue
		}
		w.mu.Lock()
		busy := len(w.runs) > 0
		w.mu.Unlock()
		if busy {
			m.laneMu.Unlock()
			return fmt.Errorf("%w: cannot remove agent %q while it is running; cancel it first", ErrAgentBusy, id)
		}
	}
	m.laneMu.Unlock()

	if err := Use(cfg); err != nil {
		return err
	}

	m.laneMu.Lock()
	for _, id := range AllAgents {
		if _, ok := m.workers[id]; !ok {
			m.workers[id] = &agentWorkerState{runs: map[int64]*activeRun{}}
		}
	}
	m.laneMu.Unlock()

	m.cfgMu.Lock()
	nextModels := make(map[AgentID]string, len(Models))
	for id, choices := range Models {
		if len(choices) == 0 {
			continue
		}
		if cur, ok := m.models[id]; ok && slices.Contains(choices, cur) {
			nextModels[id] = cur
			continue
		}
		nextModels[id] = choices[0]
		if v, _ := m.store.Setting("model." + string(id)); slices.Contains(choices, v) {
			nextModels[id] = v
		}
	}
	m.models = nextModels
	m.cfgMu.Unlock()

	// Clear cached rules stamps so active sessions re-bootstrap with any updated guide/hand-off rules.
	m.rulesMu.Lock()
	m.rulesSent = map[string]string{}
	m.rulesMu.Unlock()

	m.Notify(Event{Kind: EventConfigChanged})
	m.Notify(Event{Kind: EventSnapshot})
	return nil
}

// Snapshot returns a copy of the current runtime snapshot for an agent, across every channel it is working in.
func (m *Manager) Snapshot(id AgentID) Snapshot {
	model := m.Model(id)
	queueLen := m.queued(func(l lane) bool { return l.agent == id }, false)
	w := m.worker(id)
	w.mu.Lock()
	defer w.mu.Unlock()
	snap := Snapshot{
		Agent:      id,
		State:      StateIdle,
		QueueLen:   queueLen,
		SessionID:  w.sessionID,
		LastError:  w.lastError,
		Model:      model,
		Activities: slices.Clone(w.activities),
	}
	if w.failed {
		snap.State = StateError
	}
	var names, actions []string
	for _, channelID := range slices.Sorted(maps.Keys(w.runs)) {
		r := w.runs[channelID]
		snap.State = StateRunning
		if snap.StartedAt.IsZero() || r.startedAt.Before(snap.StartedAt) {
			snap.StartedAt = r.startedAt
		}
		names = append(names, r.channelName)
		actions = append(actions, r.action)
	}
	snap.ChannelName = strings.Join(names, ", #")
	snap.CurrentAction = strings.Join(actions, " · ")
	return snap
}

// AnyRunning reports whether any agent is currently in a turn.
func (m *Manager) AnyRunning() bool {
	return m.running(0)
}

func (m *Manager) running(channelID int64) bool {
	for _, id := range AllAgents {
		w := m.worker(id)
		w.mu.Lock()
		_, in := w.runs[channelID]
		busy := in || (channelID == 0 && len(w.runs) > 0)
		w.mu.Unlock()
		if busy {
			return true
		}
	}
	return false
}

// Busy reports whether any agent is in a turn or queued in this channel.
func (m *Manager) Busy(channelID int64) bool {
	return m.running(channelID) || m.queued(func(l lane) bool { return l.channel == channelID }, false) > 0
}

// EnqueueHumanMessage persists a human message and wakes any @mentioned agents.
func (m *Manager) EnqueueHumanMessage(channelID int64, body string) (store.Message, []AgentID, error) {
	msg, err := m.store.PostMessage(channelID, "YOU", body, 0, 0)
	if err != nil {
		return store.Message{}, nil, err
	}
	targets := ParseMentions(body, true, "")
	for _, agent := range targets {
		m.enqueue(agent, wakeTask{
			ChannelID:    channelID,
			TriggerMsgID: msg.ID,
			Hop:          0,
		})
	}
	m.emit(Event{Kind: EventMessagePosted, ChannelID: channelID})
	return msg, targets, nil
}

func (m *Manager) enqueue(agent AgentID, task wakeTask) {
	select {
	case m.queue(lane{agent, task.ChannelID}) <- task:
	default:
		w := m.worker(agent)
		w.mu.Lock()
		w.appendActivityLocked("", "queue full; dropped wake")
		w.mu.Unlock()
		_, _ = m.store.PostMessage(task.ChannelID, "SYSTEM", fmt.Sprintf(
			"%s was not woken: its queue is full. Mention it again once it is idle.", Registry[agent].Display), task.Hop, 0)
		m.emit(Event{Kind: EventMessagePosted, ChannelID: task.ChannelID})
	}
	m.emit(Event{Kind: EventSnapshot, Agent: agent, ChannelID: task.ChannelID})
}

// Cancel drops an agent's queued wakes and stops its active turns in one channel, or in every channel when channelID is 0; false if it had neither.
func (m *Manager) Cancel(agent AgentID, channelID int64) bool {
	stopped := m.queued(func(l lane) bool {
		return l.agent == agent && (channelID == 0 || l.channel == channelID)
	}, true) > 0
	w := m.worker(agent)
	w.mu.Lock()
	defer w.mu.Unlock()
	for id, r := range w.runs {
		if channelID == 0 || id == channelID {
			r.cancel()
			stopped = true
		}
	}
	return stopped
}

// CancelAll cancels every agent in one channel, or everywhere when channelID is 0, and returns how many had work to stop.
func (m *Manager) CancelAll(channelID int64) int {
	stopped := 0
	for _, id := range AllAgents {
		if m.Cancel(id, channelID) {
			stopped++
		}
	}
	return stopped
}

// Shutdown cancels all active runs and waits for worker goroutines to exit.
func (m *Manager) Shutdown() {
	m.laneMu.Lock()
	m.rootCancel()
	m.laneMu.Unlock()
	m.wg.Wait()
}

func (w *agentWorkerState) appendActivityLocked(channelName, text string) {
	text = strings.TrimSpace(text)
	if text == "" {
		return
	}
	w.activities = append(w.activities, ActivityEntry{
		Timestamp: store.Now(),
		Channel:   channelName,
		Text:      text,
	})
	if len(w.activities) > maxActivityEntries {
		w.activities = w.activities[len(w.activities)-maxActivityEntries:]
	}
}

func (m *Manager) runWorker(l lane, q chan wakeTask) {
	defer m.wg.Done()
	id := l.agent
	for {
		select {
		case <-m.rootCtx.Done():
			return
		case task := <-q:
			if task.Hop == 0 || m.settle(l) {
				m.executeTask(id, task)
			}
		}
	}
}

func (m *Manager) settle(l lane) bool {
	ctx, cancel := context.WithTimeout(m.rootCtx, relaySettle)
	defer cancel()
	w := m.worker(l.agent)
	w.mu.Lock()
	w.runs[l.channel] = &activeRun{action: "waiting for hand-offs to settle", startedAt: time.Now(), cancel: cancel}
	w.mu.Unlock()
	m.emit(Event{Kind: EventSnapshot, Agent: l.agent})
	<-ctx.Done()
	w.mu.Lock()
	delete(w.runs, l.channel)
	w.mu.Unlock()
	m.emit(Event{Kind: EventSnapshot, Agent: l.agent})
	return errors.Is(ctx.Err(), context.DeadlineExceeded)
}

var issueChannel = regexp.MustCompile(`^([a-z0-9]+-\d+)(-|$)`)

// issueKey names the issue a channel was opened for: such a channel's name begins with the key.
func issueKey(channelName string) string {
	m := issueChannel.FindStringSubmatch(channelName)
	if m == nil || !strings.HasPrefix(m[1], strings.ToLower(IssueKey)+"-") {
		return ""
	}
	return strings.ToUpper(m[1])
}

func (m *Manager) executeTask(id AgentID, task wakeTask) {
	meta := Registry[id]
	w := m.worker(id)

	ch, err := m.channelByID(task.ChannelID)
	chName := "general"
	if err == nil {
		chName = ch.Name
	}
	// A channel is usually opened before its issue has a branch, so it follows the issue until it has one.
	if issue, err := m.store.GetIssue(issueKey(ch.Name)); err == nil && ch.Branch == "" && issue.Branch != "" && m.store.SetChannelBranch(ch.ID, issue.Branch) == nil {
		ch.Branch = issue.Branch
		m.emit(Event{Kind: EventChannelsChanged, ChannelID: ch.ID})
	}

	sess, err := m.store.GetSession(task.ChannelID, string(id))
	if err != nil {
		m.recordWorkerError(id, task.ChannelID, chName, "", fmt.Sprintf("load session: %v", err))
		return
	}

	mode := MemoryMode()
	// A lean hand-off starts the receiving agent fresh, seeded with a checkpoint instead of its earlier turns.
	checkpoint := mode == ModeLean && task.Hop > 0
	if checkpoint {
		sess.SessionID = ""
	}

	// Cache-aware session reset: if an idle session's prompt cache has expired and its previous turn
	// was large, re-anchor with a compact Canonical Brief instead of re-paying cold input tokens.
	sessionReset := false
	if sess.SessionID != "" && mode != ModeOff {
		if prevRun, ok, err := m.store.LastCompletedRun(task.ChannelID, string(id)); err == nil && shouldAutoResetSession(sess, prevRun, ok, Memory, time.Now().Unix()) {
			sess.SessionID = ""
			sessionReset = true
			w.mu.Lock()
			w.appendActivityLocked(chName, fmt.Sprintf("re-anchored session after idle cache expiry (prev input %d tokens)", prevRun.InputTokens))
			w.mu.Unlock()
		}
	}

	var delta []store.Message
	if sess.LastSeenMsgID > 0 {
		delta, err = m.store.ListMessagesSince(task.ChannelID, sess.LastSeenMsgID)
	} else {
		limit := 30
		if _, hasState, _ := m.store.GetWorkState(task.ChannelID); hasState {
			limit = 8
		}
		delta, err = m.store.ListMessages(task.ChannelID, limit)
	}
	if err != nil {
		m.recordWorkerError(id, task.ChannelID, chName, sess.SessionID, fmt.Sprintf("load messages: %v", err))
		return
	}
	// The watermark only moves to what this turn was shown, so messages posted mid-run arrive next wake.
	latestID := sess.LastSeenMsgID
	unread := delta[:0]
	worthATurn := false
	for _, msg := range delta {
		latestID = max(latestID, msg.ID)
		if msg.Sender != meta.Display {
			unread = append(unread, msg)
			worthATurn = worthATurn || msg.Sender != "SYSTEM"
		}
	}
	delta = unread
	skipped := 0
	if checkpoint {
		delta = slices.DeleteFunc(delta, func(msg store.Message) bool {
			drop := msg.ID != task.TriggerMsgID && msg.Sender != "YOU" && !slices.Contains(ParseMentions(msg.Body, true, ""), id)
			if drop {
				skipped++
			}
			return drop
		})
	}
	// A wake whose mention was already read finds at most SYSTEM notices; those ride along with the next real message.
	if !worthATurn {
		m.emit(Event{Kind: EventSnapshot, Agent: id, ChannelID: task.ChannelID})
		return
	}

	runID, err := m.store.CreateRun(task.ChannelID, string(id), task.TriggerMsgID, task.Hop)
	if err != nil {
		m.recordWorkerError(id, task.ChannelID, chName, sess.SessionID, fmt.Sprintf("create run: %v", err))
		return
	}

	memBefore, _ := m.store.LatestMemoryEventID()
	var brief *store.MemoryBrief
	var memDeltas []store.MemoryEvidence
	var injectedIDs []string
	newMemWatermark := sess.LastSeenMemoryEventID

	rulesKey := fmt.Sprintf("%d/%s", task.ChannelID, id)
	var stateText string
	ws, hasState, _ := m.store.GetWorkState(ch.ID)
	hasState = hasState && mode != ModeOff
	if hasState {
		var sb strings.Builder
		writeBrief(&sb, &store.MemoryBrief{WorkState: &ws})
		stateText = sb.String()
	}

	if mode == ModeOff {
		// The control arm is sent nothing from memory.
	} else if sess.SessionID == "" {
		b, bErr := m.store.SelectBrief(store.BriefOptions{
			ChannelID:    ch.ID,
			ChannelName:  ch.Name,
			IssueKey:     issueKey(ch.Name),
			Branch:       ch.Branch,
			Actor:        meta.Display,
			RepoSlots:    Slots(),
			ChangedPaths: changedPaths(m.factoryRoot, ch.Branch),
			RoleKinds:    meta.DefaultRoleMemoryKinds(),
			MaxItems:     Memory.BriefMaxItems,
			MaxChars:     Memory.BriefMaxChars,
		})
		if bErr == nil && (b.WorkState != nil || len(b.Memories) > 0) {
			brief = &b
			for _, mItem := range b.Memories {
				injectedIDs = append(injectedIDs, mItem.ID)
			}
		}
		if memBefore > newMemWatermark {
			newMemWatermark = memBefore
		}
	} else {
		m.rulesMu.Lock()
		if hasState && m.stateSent[rulesKey] != stateText {
			brief = &store.MemoryBrief{WorkState: &ws}
		}
		m.rulesMu.Unlock()
		deltas, latestMem, dErr := m.store.ListMemoryDeltasSince(sess.LastSeenMemoryEventID, crossChannelScopes(), ch.ID, 5)
		if dErr == nil {
			for _, mItem := range deltas {
				if pol, pErr := m.store.EvaluateAccess(mItem.MemoryObject, meta.Display, "read", time.Now().Unix()); pErr == nil && pol.Allowed {
					memDeltas = append(memDeltas, mItem)
					injectedIDs = append(injectedIDs, mItem.ID)
				}
			}
			if latestMem > newMemWatermark {
				newMemWatermark = latestMem
			}
		}
	}
	_ = m.store.SetRunMemory(runID, injectedIDs, sessionReset)

	ctx, cancel := context.WithCancel(m.rootCtx)
	defer cancel()

	w.mu.Lock()
	w.runs[task.ChannelID] = &activeRun{channelName: chName, action: "starting turn...", startedAt: time.Now(), cancel: cancel}
	w.failed = false
	w.sessionID = sess.SessionID
	w.lastError = ""
	w.appendActivityLocked(chName, fmt.Sprintf("woke in #%s (hop %d)", chName, task.Hop))
	w.mu.Unlock()
	m.emit(Event{Kind: EventSnapshot, Agent: id, ChannelID: task.ChannelID})

	rules, rulesStamp := m.sessionRules(meta, ch)
	m.rulesMu.Lock()
	if sess.SessionID != "" && m.rulesSent[rulesKey] == rulesStamp {
		rules = standingRules(id)
	}
	m.rulesMu.Unlock()

	if checkpoint {
		note := "This is a hand-off checkpoint: you start a fresh session and earlier turns are not replayed.\n"
		if skipped > 0 {
			note += fmt.Sprintf("(%d messages for others left out; `factory read --channel %s` prints them)\n", skipped, ch.Name)
		}
		var changes string
		if !meta.SeesChanges { // SeesChanges agents already get this list below
			if changes = changeSummary(m.factoryRoot, ch.Branch); len(changes) > 1200 {
				changes = strings.ToValidUTF8(changes[:1200], "") + "\n(cut)\n"
			}
		}
		if changes != "" {
			note += "Files changed against main:\n" + changes
		}
		rules += note
		payload, _ := json.Marshal(map[string]any{"hop": task.Hop, "work_state": stateText, "changes": changes})
		_, _ = m.store.RecordRuntimeEvent(store.MemoryEvent{
			EventType: "checkpoint", Actor: meta.Display, ChannelID: ch.ID, RunID: runID,
			IssueKey: issueKey(ch.Name), PayloadJSON: string(payload),
		})
	}

	prompt := m.buildPrompt(meta, ch, rules, brief, memDeltas, task.TriggerMsgID, delta)
	reply, newSessionID, tokens, toolObs, runErr := m.invokeCLI(ctx, id, task.ChannelID, runID, ch.Name, ch.Branch, sess.SessionID, prompt)
	_ = m.store.SetRunTokens(runID, tokens.input, tokens.cached, tokens.output)
	firstTurn := tokens.firstTurn
	if sess.SessionID != "" {
		firstTurn = 0 // only a fresh session shows the static context
	}
	_ = m.store.SetRunMetrics(runID, store.RunMetrics{
		Arm: ArmName(mode), CacheWrite: tokens.cacheWrite, Turns: tokens.turns, MemoryOnlyTurns: tokens.memoryOnly,
		MemoryCalls: tokens.memoryCalls, DesignCalls: tokens.designCalls, OtherMCPCalls: tokens.otherCalls, FirstTurnTokens: firstTurn,
	})

	if runErr != nil {
		status := "failed"
		if ctx.Err() != nil {
			status = "killed"
		}
		_ = m.store.UpdateRun(runID, status, "", runErr.Error())
		m.recordWorkerError(id, task.ChannelID, chName, newSessionID, runErr.Error())
		_, _ = m.store.PostMessage(
			task.ChannelID,
			"SYSTEM",
			fmt.Sprintf("%s %s in #%s: %s", meta.Display, status, chName, runErr.Error()),
			task.Hop,
			runID,
		)
		m.emit(Event{Kind: EventMessagePosted, ChannelID: task.ChannelID})
		return
	}

	if strings.TrimSpace(reply) == "" {
		reply = "(completed with empty output)"
	}
	posted, err := m.store.PostMessage(task.ChannelID, meta.Display, reply, task.Hop, runID)
	if err != nil {
		_ = m.store.UpdateRun(runID, "failed", "", err.Error())
		m.recordWorkerError(id, task.ChannelID, chName, newSessionID, err.Error())
		return
	}
	if newSessionID == "" {
		newSessionID = sess.SessionID
	}
	memAfter, _ := m.store.LatestMemoryEventID()
	if memAfter > newMemWatermark {
		newMemWatermark = memAfter
	}
	_ = m.store.UpsertSessionWithMemory(task.ChannelID, string(id), newSessionID, latestID, newMemWatermark)
	_ = m.store.UpdateRun(runID, "done", truncateLine(reply, 120), "")
	_, _ = m.store.UpsertWorkState(store.WorkState{
		ChannelID:     ch.ID,
		IssueKey:      issueKey(ch.Name),
		Branch:        ch.Branch,
		LastHandoffBy: meta.Display,
	}, meta.Display, "handoff", posted.ID, runID)
	// Record causally linked inter-agent message & tool observation events in the append-only log.
	msgPayload, _ := json.Marshal(map[string]any{"hop": task.Hop, "summary": truncateLine(reply, 240)})
	msgEvID, _ := m.store.RecordRuntimeEvent(store.MemoryEvent{
		EventType:   "message",
		Actor:       meta.Display,
		ChannelID:   ch.ID,
		MessageID:   posted.ID,
		RunID:       runID,
		IssueKey:    issueKey(ch.Name),
		PayloadJSON: string(msgPayload),
	})
	if len(toolObs) > 0 {
		obsPayload, _ := json.Marshal(map[string]any{"actions": toolObs})
		_, _ = m.store.RecordRuntimeEvent(store.MemoryEvent{
			EventType:       "tool_result",
			Actor:           meta.Display,
			ChannelID:       ch.ID,
			MessageID:       posted.ID,
			RunID:           runID,
			IssueKey:        issueKey(ch.Name),
			CausedByEventID: msgEvID,
			PayloadJSON:     string(obsPayload),
		})
	}
	m.rulesMu.Lock()
	m.rulesSent[rulesKey] = rulesStamp
	m.stateSent[rulesKey] = stateText
	m.rulesMu.Unlock()

	w.mu.Lock()
	delete(w.runs, task.ChannelID)
	w.sessionID = newSessionID
	w.lastError = ""
	w.appendActivityLocked(chName, "completed turn")
	w.mu.Unlock()

	m.emit(Event{Kind: EventMessagePosted, Agent: id, ChannelID: task.ChannelID})
	m.emit(Event{Kind: EventSnapshot, Agent: id, ChannelID: task.ChannelID})
	if memAfter > memBefore {
		m.emit(Event{Kind: EventMemoryChanged, Agent: id, ChannelID: task.ChannelID})
	}

	peers := ParseMentions(reply, false, id)
	relayOn, maxHops := m.RelayConfig()
	relayed, _ := m.store.RelayedRunsSinceHuman(task.ChannelID)
	switch {
	case len(peers) == 0:
		if task.Hop > 0 && endsWithoutNextStep(reply) {
			_, _ = m.store.PostMessage(task.ChannelID, "SYSTEM", fmt.Sprintf(
				"%s ended a relayed turn without a hand-off or a question. %s: if the story is not finished, mention who acts next.",
				meta.Display, Sponsor), task.Hop, runID)
			m.emit(Event{Kind: EventMessagePosted, ChannelID: task.ChannelID})
		}
	case relayOn && relayed < maxHops:
		for _, peer := range peers {
			m.enqueue(peer, wakeTask{
				ChannelID:    task.ChannelID,
				TriggerMsgID: posted.ID,
				Hop:          task.Hop + 1,
			})
		}
	default:
		// Say so in chat: a silently dropped hand-off looks like an agent ignoring its teammate.
		_, _ = m.store.PostMessage(task.ChannelID, "SYSTEM", fmt.Sprintf(
			"%s mentioned %v but nobody was woken: auto-relay is %s and this channel has used %d of max_hops=%d relayed turns since %s's last message. Mention them yourself to continue, or raise it with /relay on <hops>.",
			meta.Display, peers, map[bool]string{true: "on", false: "off"}[relayOn], relayed, maxHops, Sponsor), task.Hop, runID)
		m.emit(Event{Kind: EventMessagePosted, ChannelID: task.ChannelID})
	}
}

func endsWithoutNextStep(reply string) bool {
	return !strings.Contains(reply, "?") && !strings.Contains(strings.ToLower(reply), strings.ToLower(Sponsor))
}

func (m *Manager) recordWorkerError(id AgentID, channelID int64, chName, sessionID, errText string) {
	w := m.worker(id)
	w.mu.Lock()
	delete(w.runs, channelID)
	w.failed = true
	if sessionID != "" {
		w.sessionID = sessionID
	}
	w.lastError = errText
	w.appendActivityLocked(chName, "ERROR: "+errText)
	w.mu.Unlock()
	m.emit(Event{Kind: EventSnapshot, Agent: id})
}

func (m *Manager) channelByID(channelID int64) (store.Channel, error) {
	channels, err := m.store.ListChannels()
	if err != nil {
		return store.Channel{}, err
	}
	for _, ch := range channels {
		if ch.ID == channelID {
			return ch, nil
		}
	}
	return store.Channel{ID: channelID, Name: "general"}, nil
}

const chatStyleRules = `
Output style. Shape every chat reply so it can be acted on:
1. Lead with the answer or next action: command, path, or snippet first.
2. Number multi-step work; one bounded action per step.
3. End with one next action doable in under two minutes.
4. Finish the current issue before raising a new one.
5. Restate progress each turn ("step 3 of 5 done").
6. Give time estimates in concrete units, never "a bit".
7. After a change, show what now works.
8. Errors: state location, cause, and fix. No drama.
9. Cap lists to 5 items.
10. No preamble, no recaps, no closers.
Exceptions: explain fully when asked to explain. Confirm before destructive actions. After three failed fixes, stop and name the doubtful assumption. If the request is ambiguous, ask one short question.

`

// maxPromptBytes keeps the prompt under Linux's ~128 KB limit for a single argv string.
const maxPromptBytes = 100_000

const handOffOnce = "- Hand off once. If an earlier reply of yours already handed this work to a teammate and the new messages change nothing for them, say the hand-off stands and write their name without the @.\n"

const maxBystanderChars = 800

func handOffRule(meta AgentMeta) string {
	if meta.HandOff == "" {
		return ""
	}
	return "- Hand-off: " + meta.HandOff + "\n" + handOffOnce
}

func standingRules(id AgentID) string {
	return "The policies, rules and output style from your earlier turns in this session still apply.\n" +
		"- Your final reply is posted to this channel. An @name in it wakes that teammate; a name without the @ does not.\n" +
		handOffRule(Registry[id])
}

func teammates(prefix string) string {
	names := make([]string, len(AllAgents))
	for i, id := range AllAgents {
		names[i] = prefix + string(id)
	}
	return strings.Join(names, ", ")
}

func (m *Manager) sessionRules(meta AgentMeta, ch store.Channel) (text, stamp string) {
	var b strings.Builder
	var paths []string
	if m.factoryRoot != "" {
		paths = policies(m.factoryRoot, ch.Branch, meta)
		b.WriteString(bootstrap(paths))
	}
	b.WriteString("Rules:\n")
	b.WriteString("- Your final reply is automatically posted to this chat channel; do NOT shell out to post messages.\n")
	fmt.Fprintf(&b, "- Each of %s in your reply wakes that teammate to respond next, even inside backticks. Use it whenever you need them to act (never @all).\n", teammates("@"))
	fmt.Fprintf(&b, "- To refer to a teammate without waking them, write the name without the @ sign: %s.\n", teammates(""))
	b.WriteString(handOffRule(meta))
	fmt.Fprintf(&b, "- Issues: the board is built in. Run `factory issue help` for the commands; `factory issue show <key>` prints an issue with its comments. Before you hand off, comment what you did on the story's issue with `factory issue comment <key> <text>`. Statuses, in order: %s.\n", strings.Join(Statuses, ", "))
	mode := MemoryMode()
	switch mode {
	case ModeFull:
		b.WriteString("- Memory: run `factory memory help` for cross-story memory. Use `factory memory query <terms>` or `show <MEM-ID>` (supports `--as-of` history) for details; use `record`/`update`/`supersede`/`compress` for reusable helpers (`reuse`), rulings (`ruling`), pitfalls (`pitfall`), or decisions (`decision`), and `share`/`revoke` for restricted sharing contracts.\n")
	case ModeLean:
		b.WriteString("- Memory: `factory memory query <terms>` lists one line per hit; run `factory memory show <MEM-ID>` only for one you need. `record` only what a later story will reuse (`reuse`, `ruling`, `pitfall`, `decision`); `factory memory help` lists the rest.\n")
	}
	fmt.Fprintf(&b, "- Keep the work moving until the story is done: never end a turn on a story without either a hand-off, a direct question for %s, or a statement that the story is finished. Stop for %s only when you need their decision.\n", Sponsor, Sponsor)
	if ch.Branch != "" && len(Repos) > 0 {
		fmt.Fprintf(&b, "- Gates: from the factory root run `factory gates %s`. It runs the gates of each changed worktree once per tree state and replays the stored result while the tree is unchanged, so quote its result lines as your evidence.\n", ch.Branch)
	}
	if mode != ModeOff {
		b.WriteString("- Work state: before you hand off, record what the next teammate needs with `factory memory state`: `--goal`, `--stage`, `--add-decision`, and `--add-finding \"file:line - problem - fix\"` once per open finding (the last 10 are kept; `--clear-findings` once all are fixed). Do not repeat in chat what is recorded there or on the issue.\n")
	}
	b.WriteString("- Put temporary files under $TMPDIR, never a hard-coded /tmp. $TMPDIR is deleted when this channel is closed.\n")
	b.WriteString("- Keep responses concise, factual, and grounded in files/commands you actually observed.\n")
	b.WriteString(chatStyleRules)
	text = b.String()
	stamp = text
	for _, path := range paths {
		if info, err := os.Stat(path); err == nil {
			stamp += info.ModTime().String()
		}
	}
	return text, stamp
}

func changeSummary(root, branch string) string {
	if branch == "" || !filepath.IsLocal(branch) {
		return ""
	}
	var b strings.Builder
	for _, slot := range Slots() {
		git := func(args ...string) string {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			args = append([]string{"-C", filepath.Join(root, "worktrees", branch, slot)}, args...)
			out, _ := exec.CommandContext(ctx, "git", args...).Output()
			return strings.TrimSpace(string(out))
		}
		stat, untracked := git("diff", "--stat", "main"), git("ls-files", "--others", "--exclude-standard")
		if stat == "" && untracked == "" {
			continue
		}
		fmt.Fprintf(&b, "[%s at %s]\n%s\n", slot, git("rev-parse", "--short", "HEAD"), stat)
		if untracked != "" {
			fmt.Fprintf(&b, "untracked: %s\n", strings.ReplaceAll(untracked, "\n", ", "))
		}
	}
	if b.Len() > 3000 {
		return strings.ToValidUTF8(b.String()[:3000], "") + "\n(cut; run git diff --stat main in the worktree for the rest)\n"
	}
	return b.String()
}

func shouldAutoResetSession(sess store.Session, prevRun store.Run, hasPrev bool, cfg MemoryConfig, nowUnix int64) bool {
	if sess.SessionID == "" || !hasPrev || cfg.ResetInputTokens <= 0 || cfg.CacheTTLSeconds <= 0 {
		return false
	}
	if prevRun.InputTokens < int64(cfg.ResetInputTokens) || sess.UpdatedUnix <= 0 {
		return false
	}
	return nowUnix-sess.UpdatedUnix >= int64(cfg.CacheTTLSeconds)
}

func crossChannelScopes() []string {
	scopes := []string{"project"}
	for _, slot := range Slots() {
		scopes = append(scopes, "repo:"+strings.ToLower(slot))
	}
	return scopes
}

func changedPaths(root, branch string) []string {
	if root == "" || branch == "" || !filepath.IsLocal(branch) {
		return nil
	}
	var out []string
	for _, slot := range Slots() {
		dir := filepath.Join(root, "worktrees", branch, slot)
		if info, err := os.Stat(dir); err != nil || !info.IsDir() {
			continue
		}
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		diffOut, _ := exec.CommandContext(ctx, "git", "-C", dir, "diff", "--name-only", "main").Output()
		untrackedOut, _ := exec.CommandContext(ctx, "git", "-C", dir, "ls-files", "--others", "--exclude-standard").Output()
		cancel()
		for _, raw := range []string{string(diffOut), string(untrackedOut)} {
			for _, line := range strings.Split(strings.TrimSpace(raw), "\n") {
				if line = strings.TrimSpace(line); line != "" {
					out = append(out, line)
				}
			}
		}
	}
	return out
}

func formatMemoryPointer(m store.MemoryEvidence) string {
	pathNote := ""
	if m.PathPrefix != "" {
		pathNote = " path=" + m.PathPrefix
	}
	cite := m.Provenance.Citation()
	if cite != "" {
		cite = " (" + cite + ")"
	}
	return fmt.Sprintf("- [%s|%s|%s%s] %s%s\n", m.ID, m.Kind, m.Scope, pathNote, m.Summary, cite)
}

func writeBrief(b *strings.Builder, brief *store.MemoryBrief) {
	if brief == nil {
		return
	}
	if brief.WorkState != nil {
		ws := brief.WorkState
		b.WriteString("Current canonical work state:\n")
		if ws.Stage != "" {
			fmt.Fprintf(b, "- Stage: %s\n", ws.Stage)
		}
		if ws.Goal != "" {
			fmt.Fprintf(b, "- Goal: %s\n", ws.Goal)
		}
		if ws.LastGateSummary != "" {
			fmt.Fprintf(b, "- Latest gates: %s\n", ws.LastGateSummary)
		}
		if len(ws.OpenFindings) > 0 {
			fmt.Fprintf(b, "- Open findings: %s\n", strings.Join(ws.OpenFindings, "; "))
		}
		if len(ws.DecisionsMade) > 0 {
			fmt.Fprintf(b, "- Story decisions: %s\n", strings.Join(ws.DecisionsMade, "; "))
		}
	}
	if len(brief.Memories) > 0 {
		b.WriteString("Relevant long-term memories (run `factory memory show <ID>` for details):\n")
		for _, m := range brief.Memories {
			b.WriteString(formatMemoryPointer(m))
		}
		if brief.Truncated > 0 {
			fmt.Fprintf(b, "(%d more scoped memories available via `factory memory query`)\n", brief.Truncated)
		}
	}
}

func (m *Manager) buildPrompt(meta AgentMeta, ch store.Channel, rules string, brief *store.MemoryBrief, memDeltas []store.MemoryEvidence, triggerMsgID int64, messages []store.Message) string {
	for i, msg := range messages {
		targets := ParseMentions(msg.Body, true, "")
		forOthers := !slices.Contains(targets, meta.ID) && (len(targets) > 0 || msg.Sender != "YOU")
		if forOthers && msg.ID != triggerMsgID && len(msg.Body) > maxBystanderChars {
			messages[i].Body = fmt.Sprintf("%s [cut from %d characters because it is addressed to others; `factory read --channel %s --id %d` prints the full text]",
				truncateLine(msg.Body, maxBystanderChars), len(msg.Body), ch.Name, msg.ID)
		}
	}
	// Keep the newest messages that fit; an oversized newest message is cut rather than dropped.
	first, size := len(messages), 0
	for first > 0 && size+len(messages[first-1].Body) <= maxPromptBytes {
		first--
		size += len(messages[first].Body)
	}
	if first == len(messages) && first > 0 {
		first--
		messages[first].Body = messages[first].Body[:maxPromptBytes]
	}
	omitted := first
	messages = messages[first:]

	var b strings.Builder
	fmt.Fprintf(&b, "You are %s (%s) in the %s factory team chat.\n", meta.Display, meta.Role, Project)
	fmt.Fprintf(&b, "Active channel: #%s\n", ch.Name)
	if ch.Branch != "" {
		fmt.Fprintf(&b, "Bound branch: %s (worktrees when created: ./worktrees/%s/{%s})\n", ch.Branch, ch.Branch, strings.Join(Slots(), ","))
	} else {
		b.WriteString("Bound branch: none (working from the factory root).\n")
	}
	if key := issueKey(ch.Name); key != "" {
		fmt.Fprintf(&b, "Issue: %s. Its description is the spec for this channel: read it with `factory issue show %s` before you act.\n", key, key)
	}
	b.WriteString(rules)
	writeBrief(&b, brief)
	if meta.SeesChanges {
		if changes := changeSummary(m.factoryRoot, ch.Branch); changes != "" {
			fmt.Fprintf(&b, "Worktree changes against main right now:\n%s", changes)
		}
	}
	b.WriteString("Recent unread channel messages:\n")
	if omitted > 0 {
		fmt.Fprintf(&b, "(%d older unread messages omitted for length)\n", omitted)
	}
	for _, msg := range messages {
		fmt.Fprintf(&b, "[%s] %s: %s\n", msg.CreatedAt, msg.Sender, msg.Body)
	}
	if len(memDeltas) > 0 {
		b.WriteString("New cross-channel memories recorded since your last turn:\n")
		for _, dm := range memDeltas {
			b.WriteString(formatMemoryPointer(dm))
		}
	}
	return b.String()
}

func (m *Manager) addDirs(branch string) []string {
	var dirs []string
	seen := map[string]bool{}
	addIfDir := func(p string) {
		abs, err := filepath.Abs(p)
		if err != nil || seen[abs] {
			return
		}
		if info, err := os.Stat(abs); err == nil && info.IsDir() {
			seen[abs] = true
			dirs = append(dirs, abs)
		}
	}

	if branch != "" {
		for _, slot := range Slots() {
			addIfDir(filepath.Join(m.factoryRoot, "worktrees", branch, slot))
		}
	}
	if len(dirs) == 0 {
		for _, r := range Repos {
			addIfDir(RepoDir(m.factoryRoot, r))
		}
	}
	return dirs
}

func buildCLIArgs(cli string, addDirs []string, sessionID, codexOutFile, model, prompt string) []string {
	return buildCLIArgsWithAgent(cli, addDirs, sessionID, codexOutFile, model, "", prompt)
}

func buildCLIArgsWithAgent(cli string, addDirs []string, sessionID, codexOutFile, model, cliAgent, prompt string) []string {
	var args []string
	var modelArgs []string
	if model != "" {
		modelArgs = []string{"--model", model}
	}
	var agentArgs []string
	if cliAgent != "" {
		agentArgs = []string{"--agent", cliAgent}
	}
	switch cli {
	case "agy":
		args = append(args, "--mode", "accept-edits", "--output-format", "stream-json", "--dangerously-skip-permissions")
		args = append(args, modelArgs...)
		args = append(args, agentArgs...)
		if sessionID != "" {
			args = append(args, "--resume", sessionID)
		}
		for _, d := range addDirs {
			args = append(args, "--add-dir", d)
		}
		// agy's -p/--print expects the prompt as its flag value rather than a positional argument.
		args = append(args, "-p", prompt)
	case "claude":
		args = append(args, "-p", "--output-format", "stream-json", "--verbose", "--dangerously-skip-permissions")
		args = append(args, modelArgs...)
		args = append(args, agentArgs...)
		if sessionID != "" {
			args = append(args, "--resume", sessionID)
		}
		for _, d := range addDirs {
			args = append(args, "--add-dir", d)
		}
		args = append(args, "--", prompt)
	case "codex":
		if sessionID != "" {
			args = append(args, "exec", "resume", "--json", "--dangerously-bypass-approvals-and-sandbox", "--skip-git-repo-check")
			args = append(args, modelArgs...)
			args = append(args, "-o", codexOutFile, "--", sessionID, prompt)
		} else {
			args = append(args, "exec", "--json", "--dangerously-bypass-approvals-and-sandbox", "--skip-git-repo-check")
			args = append(args, modelArgs...)
			for _, d := range addDirs {
				args = append(args, "--add-dir", d)
			}
			args = append(args, "-o", codexOutFile, "--", prompt)
		}
	}
	return args
}

func buildGenericCLIArgs(spec CLISpec, addDirs []string, sessionID, model, cliAgent, branch, root, prompt string) (args []string, useStdin bool) {
	useStdin = spec.PromptVia == "stdin"
	promptUsed := false
	repl := strings.NewReplacer(
		"{{prompt}}", prompt,
		"{{model}}", model,
		"{{agent}}", cliAgent,
		"{{session}}", sessionID,
		"{{branch}}", branch,
		"{{root}}", root,
		"{{dirs}}", strings.Join(addDirs, ","),
	)
	for i := 0; i < len(spec.Args); i++ {
		raw := spec.Args[i]
		// Drop flag + placeholder pairs when an optional placeholder expands to empty (e.g. "--model", "{{model}}").
		if (raw == "--model" || raw == "-m") && i+1 < len(spec.Args) && spec.Args[i+1] == "{{model}}" && model == "" {
			i++
			continue
		}
		if raw == "--agent" && i+1 < len(spec.Args) && spec.Args[i+1] == "{{agent}}" && cliAgent == "" {
			i++
			continue
		}
		if strings.Contains(raw, "{{prompt}}") {
			promptUsed = true
		}
		val := repl.Replace(raw)
		if val == "" && (strings.Contains(raw, "{{model}}") || strings.Contains(raw, "{{agent}}") || strings.Contains(raw, "{{session}}") || strings.Contains(raw, "{{branch}}")) {
			continue
		}
		args = append(args, val)
	}
	if !useStdin && !promptUsed {
		args = append(args, prompt)
	}
	return args, useStdin
}

type tokenUsage struct {
	input, cached, output, cacheWrite    int64
	turns, memoryOnly, firstTurn         int64
	memoryCalls, designCalls, otherCalls int64
}

// tempDir is a channel's TMPDIR. It is under the user cache, not /tmp (often a small quota-limited tmpfs),
// and not under the factory root, whose length can push agents' Unix socket paths past the 108-byte limit.
func (m *Manager) tempDir(channelID int64) (string, error) {
	cache, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	root, err := filepath.Abs(m.factoryRoot)
	if err != nil {
		return "", err
	}
	sum := sha256.Sum256([]byte(root))
	return filepath.Join(cache, "factory", fmt.Sprintf("%x", sum[:4]), strconv.FormatInt(channelID, 10)), nil
}

// TempDir is a channel's TMPDIR, where the web console also keeps uploads. It may not exist yet.
func (m *Manager) TempDir(channelID int64) (string, error) {
	if m.factoryRoot == "" {
		return "", errors.New("no factory root")
	}
	return m.tempDir(channelID)
}

// RemoveTempDir deletes everything agents left in a channel's TMPDIR.
func (m *Manager) RemoveTempDir(channelID int64) error {
	if m.factoryRoot == "" {
		return nil
	}
	dir, err := m.tempDir(channelID)
	if err != nil {
		return err
	}
	return os.RemoveAll(dir)
}

func (m *Manager) invokeCLI(ctx context.Context, id AgentID, channelID, runID int64, chName, branch, sessionID, prompt string) (string, string, tokenUsage, []string, error) {
	meta := Registry[id]
	bin := meta.Binary()
	protocol := meta.EffectiveProtocol()
	addDirs := m.addDirs(branch)

	var tmpDir string
	if m.factoryRoot != "" {
		var err error
		if tmpDir, err = m.tempDir(channelID); err == nil {
			err = os.MkdirAll(tmpDir, 0o700)
		}
		if err != nil {
			return "", sessionID, tokenUsage{}, nil, fmt.Errorf("temp dir: %w", err)
		}
	}

	var codexOutFile string
	if protocol == "codex" {
		f, err := os.CreateTemp(tmpDir, "codex-last-*.txt")
		if err != nil {
			return "", sessionID, tokenUsage{}, nil, err
		}
		codexOutFile = f.Name()
		_ = f.Close()
		defer os.Remove(codexOutFile)
	}

	var args []string
	var useStdin bool
	if protocol == "generic" {
		spec, _ := CLISpecFor(meta.CLI)
		args, useStdin = buildGenericCLIArgs(spec, addDirs, sessionID, m.Model(id), meta.CLIAgent, branch, m.factoryRoot, prompt)
	} else {
		args = buildCLIArgsWithAgent(protocol, addDirs, sessionID, codexOutFile, m.Model(id), meta.CLIAgent, prompt)
	}

	cmd := exec.CommandContext(ctx, bin, args...)
	cmd.Dir = m.factoryRoot
	if useStdin {
		cmd.Stdin = strings.NewReader(prompt)
	}
	if protocol == "codex" {
		userHome, err := os.UserHomeDir()
		if err != nil {
			return "", sessionID, tokenUsage{}, nil, err
		}
		codexHome, err := factoryCodexHome(m.factoryRoot)
		if err != nil {
			return "", sessionID, tokenUsage{}, nil, fmt.Errorf("codex home: %w", err)
		}
		if err := prepareCodexHome(filepath.Join(userHome, ".codex"), codexHome); err != nil {
			return "", sessionID, tokenUsage{}, nil, fmt.Errorf("prepare codex home: %w", err)
		}
		cmd.Env = append(os.Environ(), "CODEX_HOME="+codexHome)
	}
	// shortcut: the name is taken on trust, an agent can set another's; issue a per-run token once roles run in separate containers.
	cmd.Env = append(cmd.Environ(),
		"FACTORY_AGENT="+string(id),
		"FACTORY_ROOT="+m.factoryRoot,
		"FACTORY_CHANNEL="+chName,
		"FACTORY_RUN_ID="+strconv.FormatInt(runID, 10),
		ModeEnv+"="+MemoryMode(),
	)
	if tmpDir != "" {
		cmd.Env = append(cmd.Env, "TMPDIR="+tmpDir)
	}
	// Setsid, not Setpgid: with a controlling terminal, an agent that opens /dev/tty from a background group is frozen by SIGTTIN/SIGTTOU.
	cmd.SysProcAttr = &syscall.SysProcAttr{Setsid: true}
	cmd.Cancel = func() error {
		if cmd.Process != nil {
			return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
		}
		return nil
	}
	cmd.WaitDelay = 2 * time.Second

	stdout, stdoutW := io.Pipe()
	stderr, stderrW := io.Pipe()
	cmd.Stdout, cmd.Stderr = stdoutW, stderrW

	if err := cmd.Start(); err != nil {
		return "", sessionID, tokenUsage{}, nil, fmt.Errorf("start %s: %w", bin, err)
	}

	var parsed parseAccumulator
	parsed.sessionID = sessionID
	var stderrLines []string
	var toolObs []string
	var obsMu sync.Mutex
	var scanWG sync.WaitGroup

	scanWG.Add(2)
	go func() {
		defer scanWG.Done()
		scanStream(stdout, func(line string) {
			action, note := parsed.consume(protocol, line)
			m.recordActivity(id, channelID, chName, action, note)
			if note != "" {
				obsMu.Lock()
				if len(toolObs) < 20 {
					toolObs = append(toolObs, truncateLine(note, 140))
				}
				obsMu.Unlock()
			}
		})
	}()
	go func() {
		defer scanWG.Done()
		scanStream(stderr, func(line string) {
			if len(stderrLines) < 25 {
				stderrLines = append(stderrLines, line)
			}
			m.recordActivity(id, channelID, chName, "", "stderr: "+line)
		})
	}()

	// Wait before draining: WaitDelay then bounds a pipe kept open by a background child the agent left behind.
	waitErr := cmd.Wait()
	if errors.Is(waitErr, exec.ErrWaitDelay) {
		waitErr = nil
	}
	stdoutW.Close()
	stderrW.Close()
	scanWG.Wait()

	reply := parsed.finalText()
	if codexOutFile != "" {
		if b, err := os.ReadFile(codexOutFile); err == nil && strings.TrimSpace(string(b)) != "" {
			reply = strings.TrimSpace(string(b))
		}
	}

	if waitErr != nil {
		errMsg := waitErr.Error()
		if len(stderrLines) > 0 {
			errMsg = fmt.Sprintf("%v: %s", waitErr, strings.Join(stderrLines, " | "))
		}
		return reply, parsed.sessionID, parsed.tokens, toolObs, fmt.Errorf("%s", errMsg)
	}
	return reply, parsed.sessionID, parsed.tokens, toolObs, nil
}

func (m *Manager) recordActivity(id AgentID, channelID int64, chName, action, note string) {
	if action == "" && note == "" {
		return
	}
	w := m.worker(id)
	w.mu.Lock()
	if r := w.runs[channelID]; r != nil && action != "" {
		r.action = truncateLine(action, 60)
	}
	if note != "" {
		w.appendActivityLocked(chName, note)
	}
	w.mu.Unlock()
	m.emit(Event{Kind: EventSnapshot, Agent: id})
}

func scanStream(r io.Reader, onLine func(string)) {
	br := bufio.NewReader(r)
	for {
		line, err := br.ReadString('\n')
		if line = strings.TrimSpace(line); line != "" {
			onLine(line)
		}
		if err != nil {
			return
		}
	}
}

type parseAccumulator struct {
	mu        sync.Mutex
	sessionID string
	result    string
	messages  []string
	rawLines  []string
	tokens    tokenUsage
	turnKind  map[string]int // Claude message id to the kinds of tool it used
}

func (p *parseAccumulator) consume(cli, line string) (action, note string) {
	p.mu.Lock()
	defer p.mu.Unlock()

	var obj map[string]any
	if err := json.Unmarshal([]byte(line), &obj); err != nil {
		p.rawLines = append(p.rawLines, line)
		return "", line
	}

	for _, key := range []string{"session_id", "conversation_id", "thread_id"} {
		if sid, ok := obj[key].(string); ok && sid != "" {
			p.sessionID = sid
		}
	}

	usage, _ := obj["usage"].(map[string]any)
	if result, ok := obj["result"].(map[string]any); ok && usage == nil {
		usage, _ = result["usage"].(map[string]any)
	}
	count := func(key string) int64 {
		n, _ := usage[key].(float64)
		return int64(n)
	}
	// Claude reports cache reads and writes apart from input_tokens, so they are added to make its input comparable to Codex's.
	p.tokens.cached += count("cached_input_tokens") + count("cache_read_input_tokens") + count("cache_read_tokens")
	p.tokens.input += count("input_tokens") + count("cache_creation_input_tokens") + count("cache_read_input_tokens")
	p.tokens.output += count("output_tokens")
	p.tokens.cacheWrite += count("cache_creation_input_tokens")
	p.countTurnLocked(cli, obj)

	switch cli {
	case "codex":
		return p.consumeCodexLocked(obj)
	case "agy":
		return p.consumeAgyLocked(obj)
	default:
		return p.consumeStreamJSONLocked(obj)
	}
}

func (p *parseAccumulator) consumeStreamJSONLocked(obj map[string]any) (action, note string) {
	typ, _ := obj["type"].(string)
	switch typ {
	case "system":
		if sub, _ := obj["subtype"].(string); sub != "" {
			return "session " + sub, "session " + sub
		}
	case "assistant":
		if msg, ok := obj["message"].(map[string]any); ok {
			if blocks, ok := msg["content"].([]any); ok {
				for _, raw := range blocks {
					blk, ok := raw.(map[string]any)
					if !ok {
						continue
					}
					switch blk["type"] {
					case "text":
						if txt, ok := blk["text"].(string); ok && txt != "" {
							p.messages = append(p.messages, txt)
							action = "composing reply"
							note = "reply chunk (" + fmt.Sprintf("%d chars", len(txt)) + ")"
						}
					case "tool_use":
						name, _ := blk["name"].(string)
						action = "tool: " + name
						note = "tool_use: " + name
					case "thinking":
						action = "thinking"
					}
				}
			}
		}
	case "tool_call", "tool_use":
		name, _ := obj["name"].(string)
		if name == "" {
			name, _ = obj["tool"].(string)
		}
		if name != "" {
			return "tool: " + name, "tool: " + name
		}
	case "result":
		if res, ok := obj["result"].(string); ok && res != "" {
			p.result = res
			return "finished", "result received"
		}
	}

	if txt, ok := obj["text"].(string); ok && txt != "" {
		p.messages = append(p.messages, txt)
		return "responding", ""
	}
	if res, ok := obj["result"].(string); ok && res != "" {
		p.result = res
		return "finished", "result received"
	}
	return action, note
}

// agy's stream-json is {"event":"step_update"|"result",...}, not Claude's {"type":...} shape.
func (p *parseAccumulator) consumeAgyLocked(obj map[string]any) (action, note string) {
	if res, ok := obj["result"].(map[string]any); ok {
		p.result, _ = res["response"].(string)
		status, _ := res["status"].(string)
		return "finished", "result " + status
	}
	if step, ok := obj["step_update"].(map[string]any); ok {
		if txt, _ := step["text_delta"].(string); txt != "" {
			// Deltas are fragments of one text; kept as the fallback reply if the turn dies before its result event.
			p.messages = []string{strings.Join(p.messages, "") + txt}
			return "composing reply", ""
		}
		typ, _ := step["step_type"].(string)
		if name, _ := step["tool_name"].(string); name != "" {
			typ = "tool: " + name
		}
		state, _ := step["state"].(string)
		return typ, typ + " " + state
	}
	return "", ""
}

func (p *parseAccumulator) consumeCodexLocked(obj map[string]any) (action, note string) {
	typ, _ := obj["type"].(string)
	item, _ := obj["item"].(map[string]any)
	itemType, _ := item["type"].(string)

	switch typ {
	case "thread.started":
		return "thread started", "codex thread started"
	case "turn.started":
		return "running turn", "turn started"
	case "item.started":
		switch itemType {
		case "command_execution":
			cmdStr, _ := item["command"].(string)
			return "cmd: " + truncateLine(cmdStr, 40), "running: " + cmdStr
		case "reasoning":
			return "reasoning", "reasoning..."
		}
	case "item.completed":
		switch itemType {
		case "command_execution":
			cmdStr, _ := item["command"].(string)
			return "cmd done", fmt.Sprintf("done (%v): %s", item["exit_code"], cmdStr)
		case "agent_message":
			if txt, ok := item["text"].(string); ok && txt != "" {
				p.messages = append(p.messages, txt)
				return "composing reply", "message received"
			}
		case "reasoning":
			if txt, ok := item["text"].(string); ok && txt != "" {
				return "reasoning", truncateLine(txt, 100)
			}
		}
	}
	return "", ""
}

func (p *parseAccumulator) finalText() string {
	p.mu.Lock()
	defer p.mu.Unlock()
	if strings.TrimSpace(p.result) != "" {
		return strings.TrimSpace(p.result)
	}
	if len(p.messages) > 0 {
		return strings.TrimSpace(strings.Join(p.messages, "\n\n"))
	}
	return strings.TrimSpace(strings.Join(p.rawLines, "\n"))
}

func truncateLine(s string, maxLen int) string {
	s = strings.Join(strings.Fields(s), " ")
	r := []rune(s)
	if len(r) <= maxLen {
		return s
	}
	if maxLen <= 3 {
		return string(r[:maxLen])
	}
	return string(r[:maxLen-3]) + "..."
}
