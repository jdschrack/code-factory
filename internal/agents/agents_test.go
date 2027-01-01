package agents

import (
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/jdschrack/code-factory/internal/store"
)

func init() { relaySettle = 200 * time.Millisecond }

func TestRelayedWakesSettleIntoOneTurnAndCanBeCanceled(t *testing.T) {
	tmp := t.TempDir()
	mockBin := filepath.Join(tmp, "mock-agent.sh")
	script := `#!/bin/sh
case "$*" in
  *"review finding"*"design finding"*) printf '{"type":"result","result":"fixed both"}\n' ;;
  *) printf '{"type":"result","result":"fixed one"}\n' ;;
esac
`
	if err := os.WriteFile(mockBin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_CLAUDE_BIN", mockBin)

	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := NewManager(st, tmp)
	defer mgr.Shutdown()
	ch, err := st.GetChannel("general")
	if err != nil {
		t.Fatal(err)
	}

	handOff := func(sender, body string) {
		t.Helper()
		msg, err := st.PostMessage(ch.ID, sender, body, 1, 0)
		if err != nil {
			t.Fatal(err)
		}
		mgr.enqueue(AgentID("claude"), wakeTask{ChannelID: ch.ID, TriggerMsgID: msg.ID, Hop: 2})
	}
	claudeReplies := func() []string {
		t.Helper()
		msgs, err := st.ListMessages(ch.ID, 20)
		if err != nil {
			t.Fatal(err)
		}
		var bodies []string
		for _, msg := range msgs {
			if msg.Sender == "CLAUDE" {
				bodies = append(bodies, msg.Body)
			}
		}
		return bodies
	}

	handOff("REVIEWER", "review finding @claude")
	time.Sleep(relaySettle / 4)
	handOff("DESIGNER", "design finding @claude")
	time.Sleep(4 * relaySettle)
	if got := claudeReplies(); !reflect.DeepEqual(got, []string{"fixed both"}) {
		t.Fatalf("claude replies = %q, want one turn that saw both hand-offs", got)
	}

	handOff("REVIEWER", "another finding @claude")
	time.Sleep(relaySettle / 4)
	if !mgr.Cancel(AgentID("claude"), 0) {
		t.Fatal("Cancel found nothing to stop while the wake was settling")
	}
	time.Sleep(2 * relaySettle)
	if got := claudeReplies(); len(got) != 1 {
		t.Fatalf("claude replies = %q, want the canceled wake to stay silent", got)
	}
}

func TestStallNoticeSkipsRepliesThatAddressTheSponsor(t *testing.T) {
	for reply, stalled := range map[string]bool{
		"All gates pass.": true,
		"**Next action:** Sam can review and merge PR #49.": false,
		"Which width do you want?":                          false,
	} {
		if endsWithoutNextStep(reply) != stalled {
			t.Errorf("endsWithoutNextStep(%q) = %v, want %v", reply, !stalled, stalled)
		}
	}
}

func TestParseMentions(t *testing.T) {
	got := ParseMentions("Hey @codex and @antigravity, check admin@example.com then @claude and @codex", true, "")
	want := []AgentID{AgentID("codex"), AgentID("agy"), AgentID("claude")}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ParseMentions human = %v, want %v", got, want)
	}

	gotAll := ParseMentions("@all please sync", true, "")
	if !reflect.DeepEqual(gotAll, AllAgents) {
		t.Fatalf("ParseMentions @all = %v, want %v", gotAll, AllAgents)
	}

	// Agent relay ignores @all and self-mentions.
	gotRelay := ParseMentions("@all @agy please check @claude", false, AgentID("agy"))
	wantRelay := []AgentID{AgentID("claude")}
	if !reflect.DeepEqual(gotRelay, wantRelay) {
		t.Fatalf("ParseMentions relay = %v, want %v", gotRelay, wantRelay)
	}
}

func TestMentionsInBackticksWakeButFencedCodeDoesNot(t *testing.T) {
	body := "Hand off to `@claude`.\n```\n@agy in a fence\n```\n@codex please review."
	if got := ParseMentions(body, false, AgentID("agy")); !reflect.DeepEqual(got, []AgentID{AgentID("claude"), AgentID("codex")}) {
		t.Fatalf("got %v, want [claude codex]", got)
	}
}

func TestBuildCLIArgs(t *testing.T) {
	dirs := []string{"/tmp/web", "/tmp/api"}

	agyArgs := buildCLIArgs("agy", dirs, "agy-1", "", "gemini-4-hydrogen-medium", "draft spec")
	wantAgy := []string{
		"--mode", "accept-edits", "--output-format", "stream-json", "--dangerously-skip-permissions", "--model", "gemini-4-hydrogen-medium",
		"--resume", "agy-1", "--add-dir", "/tmp/web", "--add-dir", "/tmp/api", "-p", "draft spec",
	}
	if !reflect.DeepEqual(agyArgs, wantAgy) {
		t.Fatalf("agyArgs = %v, want %v", agyArgs, wantAgy)
	}

	claudeArgs := buildCLIArgs("claude", dirs, "cl-1", "", "sonnet", "implement")
	wantClaude := []string{
		"-p", "--output-format", "stream-json", "--verbose", "--dangerously-skip-permissions", "--model", "sonnet",
		"--resume", "cl-1", "--add-dir", "/tmp/web", "--add-dir", "/tmp/api", "--", "implement",
	}
	if !reflect.DeepEqual(claudeArgs, wantClaude) {
		t.Fatalf("claudeArgs = %v, want %v", claudeArgs, wantClaude)
	}
	if got := buildCLIArgs("claude", dirs, "cl-1", "", "sonnet", "implement"); !reflect.DeepEqual(got, wantClaude) {
		t.Fatalf("designer runs the Claude CLI: got %v, want %v", got, wantClaude)
	}
	if got := buildCLIArgs("claude", dirs, "cl-1", "", "sonnet", "implement"); !reflect.DeepEqual(got, wantClaude) {
		t.Fatalf("ops runs the Claude CLI: got %v, want %v", got, wantClaude)
	}
	if got := ParseMentions("`@designer` check the design", false, AgentID("agy")); !reflect.DeepEqual(got, []AgentID{AgentID("designer")}) {
		t.Fatalf("designer mention = %v", got)
	}

	codexNew := buildCLIArgs("codex", dirs, "", "/tmp/out.txt", "gpt-6-luna", "run tests")
	wantCodexNew := []string{
		"exec", "--json", "--dangerously-bypass-approvals-and-sandbox", "--skip-git-repo-check", "--model", "gpt-6-luna",
		"--add-dir", "/tmp/web", "--add-dir", "/tmp/api", "-o", "/tmp/out.txt", "--", "run tests",
	}
	if !reflect.DeepEqual(codexNew, wantCodexNew) {
		t.Fatalf("codexNew = %v, want %v", codexNew, wantCodexNew)
	}

	codexResume := buildCLIArgs("codex", dirs, "thread-1", "/tmp/out.txt", "", "retest")
	wantCodexResume := []string{
		"exec", "resume", "--json", "--dangerously-bypass-approvals-and-sandbox", "--skip-git-repo-check",
		"-o", "/tmp/out.txt", "--", "thread-1", "retest",
	}
	if !reflect.DeepEqual(codexResume, wantCodexResume) {
		t.Fatalf("codexResume = %v, want %v", codexResume, wantCodexResume)
	}
}

func TestStreamJSONParsers(t *testing.T) {
	var claudeAcc parseAccumulator
	claudeAcc.consume("claude", `{"type":"system","subtype":"init","session_id":"claude-s1"}`)
	claudeAcc.consume("claude", `{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Bash"},{"type":"text","text":"Draft text"}]}}`)
	claudeAcc.consume("claude", `{"type":"result","result":"Implemented feature","session_id":"claude-s1"}`)
	if claudeAcc.sessionID != "claude-s1" || claudeAcc.finalText() != "Implemented feature" {
		t.Fatalf("claude parse got sid=%q reply=%q", claudeAcc.sessionID, claudeAcc.finalText())
	}

	claudeAcc.consume("claude", `{"type":"result","result":"x","usage":{"input_tokens":10,"cache_creation_input_tokens":5,"cache_read_input_tokens":100,"output_tokens":7}}`)
	if claudeAcc.tokens != (tokenUsage{input: 115, cached: 100, output: 7, cacheWrite: 5, turns: 1}) {
		t.Fatalf("claude tokens = %+v", claudeAcc.tokens)
	}
	var agyAcc parseAccumulator
	agyAcc.consume("agy", `{"event":"step_update","step_update":{"usage":{"input_tokens":1}}}`)
	agyAcc.consume("agy", `{"event":"result","result":{"response":"ok","usage":{"input_tokens":14308,"output_tokens":98,"cache_read_tokens":4000}}}`)
	if agyAcc.tokens != (tokenUsage{input: 14308, cached: 4000, output: 98}) {
		t.Fatalf("agy tokens = %+v", agyAcc.tokens)
	}

	var codexAcc parseAccumulator
	codexAcc.consume("codex", `{"type":"turn.completed","usage":{"input_tokens":50,"cached_input_tokens":40,"output_tokens":3}}`)
	if codexAcc.tokens != (tokenUsage{input: 50, cached: 40, output: 3}) {
		t.Fatalf("codex tokens = %+v", codexAcc.tokens)
	}
	codexAcc.consume("codex", `{"type":"thread.started","thread_id":"codex-t1"}`)
	codexAcc.consume("codex", `{"type":"item.completed","item":{"type":"agent_message","text":"All tests pass"}}`)
	if codexAcc.sessionID != "codex-t1" || codexAcc.finalText() != "All tests pass" {
		t.Fatalf("codex parse got sid=%q reply=%q", codexAcc.sessionID, codexAcc.finalText())
	}
}

func TestManagerAsyncWakeAndAutoRelay(t *testing.T) {
	tmp := t.TempDir()
	mockBin := filepath.Join(tmp, "mock-agent.sh")
	script := `#!/bin/sh
set -e
# When called with --output-format stream-json (agy/claude)
case "$*" in
  *"You are AGY"*)
    printf '{"event":"init","conversation_id":"agy-sess-1","init":{}}\n'
    printf '{"event":"step_update","step_update":{"step_type":"agent_response","state":"DONE","text_delta":"Spec drafted."}}\n'
    printf '{"event":"result","result":{"status":"SUCCESS","response":"Spec drafted. @claude please implement."}}\n'
    ;;
  *"You are CLAUDE"*)
    printf '{"type":"system","subtype":"init","session_id":"claude-sess-1"}\n'
    printf '{"type":"result","result":"Implemented cleanly. @agy verify.","session_id":"claude-sess-1"}\n'
    ;;
esac
`
	if err := os.WriteFile(mockBin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_AGY_BIN", mockBin)
	t.Setenv("FACTORY_CLAUDE_BIN", mockBin)

	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()

	mgr := NewManager(st, tmp)
	mgr.SetRelayConfig(true, 1) // agy (hop 0) -> claude (hop 1), stops at maxHops=1
	defer mgr.Shutdown()

	ch, err := st.GetChannel("general")
	if err != nil {
		t.Fatal(err)
	}

	_, woken, err := mgr.EnqueueHumanMessage(ch.ID, "@agy draft the spec")
	if err != nil {
		t.Fatalf("EnqueueHumanMessage error = %v", err)
	}
	if !reflect.DeepEqual(woken, []AgentID{AgentID("agy")}) {
		t.Fatalf("woken = %v, want [agy]", woken)
	}

	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		msgs, err := st.ListMessages(ch.ID, 10)
		if err != nil {
			t.Fatal(err)
		}
		if len(msgs) >= 3 && !mgr.AnyRunning() {
			if msgs[0].Sender != "YOU" || msgs[1].Sender != "AGY" || msgs[2].Sender != "CLAUDE" {
				t.Fatalf("unexpected senders: %+v", msgs)
			}
			if msgs[2].Hop != 1 {
				t.Fatalf("CLAUDE hop = %d, want 1", msgs[2].Hop)
			}
			// Ensure maxHops=1 prevented hopping back to AGY.
			time.Sleep(100 * time.Millisecond)
			msgsAfter, _ := st.ListMessages(ch.ID, 10)
			// claude's "@agy verify." is past the limit: agy stays asleep and the chat says why.
			if len(msgsAfter) != 4 || msgsAfter[3].Sender != "SYSTEM" || !strings.Contains(msgsAfter[3].Body, "nobody was woken") {
				t.Fatalf("expected a SYSTEM relay-limit notice as 4th message, got %+v", msgsAfter)
			}
			return
		}
		time.Sleep(30 * time.Millisecond)
	}
	t.Fatalf("timed out waiting for async wake + relay messages")
}

// A message posted while an agent is mid-turn must reach it on its next wake.
func TestMessagePostedDuringRunIsDeliveredNextWake(t *testing.T) {
	tmp := t.TempDir()
	mockBin := filepath.Join(tmp, "mock-agent.sh")
	script := `#!/bin/sh
case "$*" in
  *"posted mid-run"*) printf '{"type":"result","result":"saw the note"}\n' ;;
  *) sleep 0.3; printf '{"type":"result","result":"first turn done"}\n' ;;
esac
`
	if err := os.WriteFile(mockBin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_CLAUDE_BIN", mockBin)

	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := NewManager(st, tmp)
	defer mgr.Shutdown()
	ch, err := st.GetChannel("general")
	if err != nil {
		t.Fatal(err)
	}

	lastBody := func(want int) string {
		t.Helper()
		for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(20 * time.Millisecond) {
			if msgs, _ := st.ListMessages(ch.ID, 10); len(msgs) >= want {
				return msgs[len(msgs)-1].Body
			}
		}
		t.Fatalf("timed out waiting for %d messages", want)
		return ""
	}

	if _, _, err := mgr.EnqueueHumanMessage(ch.ID, "@claude start"); err != nil {
		t.Fatal(err)
	}
	for deadline := time.Now().Add(5 * time.Second); !mgr.AnyRunning() && time.Now().Before(deadline); {
		time.Sleep(5 * time.Millisecond)
	}
	if _, err := st.PostMessage(ch.ID, "AGY", "posted mid-run", 0, 0); err != nil {
		t.Fatal(err)
	}
	if got := lastBody(3); got != "first turn done" {
		t.Fatalf("first reply = %q", got)
	}

	if _, _, err := mgr.EnqueueHumanMessage(ch.ID, "@claude again"); err != nil {
		t.Fatal(err)
	}
	if got := lastBody(5); got != "saw the note" {
		t.Fatalf("second reply = %q, want the mid-run message delivered", got)
	}
}

func TestReviewerRunsTheCodexCLI(t *testing.T) {
	for _, session := range []string{"", "thread-1"} {
		want := buildCLIArgs("codex", []string{"/tmp/web"}, session, "/tmp/out.txt", "gpt-6-luna", "review")
		if got := buildCLIArgs("codex", []string{"/tmp/web"}, session, "/tmp/out.txt", "gpt-6-luna", "review"); len(got) == 0 || !reflect.DeepEqual(got, want) {
			t.Fatalf("session %q: reviewer args = %v, want %v", session, got, want)
		}
	}
	if got := ParseMentions("@reviewer then @designer", true, ""); !reflect.DeepEqual(got, []AgentID{AgentID("reviewer"), AgentID("designer")}) {
		t.Fatalf("mentions = %v", got)
	}
	var acc parseAccumulator
	acc.consume("codex", `{"type":"item.completed","item":{"type":"agent_message","text":"Two findings"}}`)
	if got := acc.finalText(); got != "Two findings" {
		t.Fatalf("reviewer reply = %q", got)
	}
}

func fullPrompt(id AgentID, ch store.Channel, msgs []store.Message) string {
	m := &Manager{}
	rules, _ := m.sessionRules(Registry[id], ch)
	return m.buildPrompt(Registry[id], ch, rules, nil, nil, 0, msgs)
}

func TestPromptCutsMessagesAddressedToOthers(t *testing.T) {
	long := strings.Repeat("detail ", 300)
	msgs := []store.Message{
		{ID: 1, Sender: "REVIEWER", Body: long + "@codex"},
		{ID: 2, Sender: "YOU", Body: long + "for everyone"},
		{ID: 3, Sender: "REVIEWER", Body: long + "@claude"},
		{ID: 4, Sender: "YOU", Body: long + "@codex"},
		{ID: 5, Sender: "CODEX", Body: long + "the trigger"},
	}
	got := (&Manager{}).buildPrompt(Registry[AgentID("claude")], store.Channel{Name: "general"}, standingRules(AgentID("claude")), nil, nil, 5, msgs)
	if n := strings.Count(got, "addressed to others"); n != 2 {
		t.Fatalf("cut %d messages, want the two that mention only codex", n)
	}
	for _, kept := range []string{"for everyone", long + "@claude", "the trigger", "End with the teammate who acts next."} {
		if !strings.Contains(got, kept) {
			t.Errorf("prompt lost %q", kept[max(0, len(kept)-20):])
		}
	}
	if strings.Contains(got, "Output style") {
		t.Error("standing rules resent the full rule block")
	}
}

func TestRulesSentOncePerSessionAndSettingsSurviveRestart(t *testing.T) {
	tmp := t.TempDir()
	mockBin := filepath.Join(tmp, "mock-agent.sh")
	script := `#!/bin/sh
case "$*" in
  *"Output style"*) printf '{"type":"result","result":"full rules?","session_id":"s1","usage":{"input_tokens":9,"cache_read_input_tokens":90,"output_tokens":2}}\n' ;;
  *) printf '{"type":"result","result":"standing rules?","session_id":"s1"}\n' ;;
esac
`
	if err := os.WriteFile(mockBin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_CLAUDE_BIN", mockBin)
	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := NewManager(st, "")
	ch, err := st.GetChannel("general")
	if err != nil {
		t.Fatal(err)
	}

	for turn, want := range []string{"full rules?", "standing rules?"} {
		if _, _, err := mgr.EnqueueHumanMessage(ch.ID, "@claude go"); err != nil {
			t.Fatal(err)
		}
		var last store.Message
		for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline) && last.Sender != "CLAUDE"; time.Sleep(20 * time.Millisecond) {
			msgs, _ := st.ListMessages(ch.ID, 1)
			last = msgs[0]
		}
		if last.Body != want {
			t.Fatalf("turn %d reply = %q, want %q", turn, last.Body, want)
		}
	}
	runs, err := st.RecentRuns(2)
	if err != nil || len(runs) != 2 || runs[1].InputTokens != 99 || runs[1].CachedTokens != 90 || runs[1].OutputTokens != 2 {
		t.Fatalf("runs = %+v, err = %v, want the first run's tokens recorded", runs, err)
	}

	mgr.SetRelayConfig(false, 7)
	mgr.Shutdown()
	restarted := NewManager(st, "")
	defer restarted.Shutdown()
	if on, hops := restarted.RelayConfig(); on || hops != 7 {
		t.Fatalf("relay after restart = (%v, %d), want (false, 7)", on, hops)
	}
}

func TestBuildPromptStaysUnderArgLimit(t *testing.T) {
	big := strings.Repeat("x", 60_000)
	msgs := []store.Message{{Body: "OLDEST"}, {Body: big}, {Body: big + "NEWEST"}}
	got := fullPrompt(AgentID("claude"), store.Channel{Name: "general"}, msgs)
	if len(got) > 128*1024 || strings.Contains(got, "OLDEST") || !strings.Contains(got, "NEWEST") || !strings.Contains(got, "2 older unread messages omitted") {
		t.Fatalf("prompt len=%d, oldest kept=%v", len(got), strings.Contains(got, "OLDEST"))
	}
	huge := []store.Message{{Body: strings.Repeat("y", 300_000)}}
	for _, id := range AllAgents {
		got := fullPrompt(id, store.Channel{Name: "general"}, nil)
		for _, want := range []string{"End with the teammate who acts next.", "factory issue comment", "In Progress", "in the Example factory team chat", "a direct question for Sam", "@agy, @claude, @codex, @designer, @reviewer, @ops"} {
			if !strings.Contains(got, want) {
				t.Errorf("%s prompt lacks %q", id, want)
			}
		}
	}
	if got := fullPrompt(AgentID("claude"), store.Channel{}, huge); len(got) > 128*1024 {
		t.Fatalf("single huge message not cut: %d", len(got))
	}
}

func TestUsageParsers(t *testing.T) {
	agy, err := parseAgyUsage([]byte(`{"response":"Gemini Models\tWeekly Limit Remaining\t91%\t2026-12-03T15:06:50Z\nClaude and GPT models\tFive Hour Limit Remaining\t100%\t1970-01-01T00:00:00Z\n"}`))
	if err != nil || !strings.Contains(agy, "Gemini Models · Weekly Limit Remaining: 91% · resets Dec") || !strings.HasSuffix(agy, "Five Hour Limit Remaining: 100%") {
		t.Fatalf("agy usage = %q err=%v", agy, err)
	}
	codex, err := parseCodexUsage([]byte(`{"type":"turn_context"}
{"type":"event_msg","payload":{"type":"token_count","rate_limits":{"primary":{"used_percent":1.0,"window_minutes":300,"resets_at":1795730070},"secondary":{"used_percent":2.0,"window_minutes":10080,"resets_at":1796154579},"plan_type":"plus"}}}
{"type":"other"}`))
	if err != nil || !strings.Contains(codex, "Plan: plus") || !strings.Contains(codex, "5h window: 1% used") || !strings.Contains(codex, "7d window: 2% used") {
		t.Fatalf("codex usage = %q err=%v", codex, err)
	}
	if _, err := parseCodexUsage([]byte(`{"type":"other"}`)); err == nil {
		t.Fatal("want an error when no limits were recorded")
	}
	limits, notes := ParseLimits("Plan: plus\nCurrent session: 13% used · resets Nov 30, 9:30pm\nGemini Models · Weekly Limit Remaining: 91%\n")
	want := []Limit{{"Current session", 13, "resets Nov 30, 9:30pm"}, {"Gemini Models · Weekly Limit", 9, ""}}
	if !reflect.DeepEqual(limits, want) || !reflect.DeepEqual(notes, []string{"Plan: plus"}) {
		t.Fatalf("ParseLimits = %+v notes=%q", limits, notes)
	}
}

func TestSubscribeFansOutAndUnsubscribes(t *testing.T) {
	st, err := store.Open(filepath.Join(t.TempDir(), "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := NewManager(st, t.TempDir())
	defer mgr.Shutdown()

	a, stopA := mgr.Subscribe()
	b, stopB := mgr.Subscribe()
	defer stopB()
	kinds := []EventKind{EventSnapshot, EventMessagePosted, EventChannelsChanged}
	for _, k := range kinds {
		mgr.Notify(Event{Kind: k, ChannelID: 7})
	}
	for name, ch := range map[string]<-chan Event{"a": a, "b": b, "Events()": mgr.Events()} {
		for _, k := range kinds {
			if ev := <-ch; ev.Kind != k || ev.ChannelID != 7 {
				t.Fatalf("%s got %+v, want kind %v", name, ev, k)
			}
		}
	}

	stopA()
	stopA() // a second call must not panic
	if _, open := <-a; open {
		t.Fatal("unsubscribed channel still open")
	}
	// A slow listener must never block the sender: overfill b's buffer while nobody reads it.
	for range 300 {
		mgr.Notify(Event{Kind: EventSnapshot})
	}
	if len(b) != cap(b) {
		t.Fatalf("b buffered %d events, want a full buffer of %d", len(b), cap(b))
	}
}

func TestPoliciesNameExistingGuidesAndBranchWorktrees(t *testing.T) {
	root := t.TempDir()
	worktree := filepath.Join(root, "worktrees", "feat", "story", "api", "AGENTS.md")
	guide := filepath.Join(root, "agents", "claude.md")
	for _, path := range []string{worktree, guide} {
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, nil, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	meta := Registry["claude"]
	meta.Guide = "agents/claude.md"
	got := policies(root, "feat/story", meta)
	if !slices.Equal(got, []string{guide, worktree}) {
		t.Fatalf("policies = %v, want the guide and the api worktree (the root has no AGENTS.md)", got)
	}
	if text := bootstrap(got); !strings.Contains(text, worktree) || !strings.Contains(text, "no merge, production or permission authority") {
		t.Fatalf("bootstrap = %q", text)
	}
	if paths := policies(root, "../elsewhere", meta); !slices.Equal(paths, []string{guide}) {
		t.Fatalf("traversal branch reached worktree policies: %v", paths)
	}
}

func TestUseRejectsBadConfig(t *testing.T) {
	defer Use(TestConfig())
	for name, cfg := range map[string]Config{
		"no agents":      {},
		"unknown cli":    {Agents: []AgentSpec{{ID: "a", CLI: "vim"}}},
		"reserved name":  {Agents: []AgentSpec{{ID: "all", CLI: "claude"}}},
		"duplicate name": {Agents: []AgentSpec{{ID: "a", CLI: "claude"}, {ID: "b", CLI: "claude", Aliases: []string{"a"}}}},
		"bad slot":       {Agents: []AgentSpec{{ID: "a", CLI: "claude"}}, Repos: []Repo{{Slot: "../x", Path: "x"}}},
		"bad issue key":  {Agents: []AgentSpec{{ID: "a", CLI: "claude"}}, IssueKey: "a-b"},
	} {
		if err := Use(cfg); err == nil {
			t.Errorf("%s: Use succeeded", name)
		}
	}
	if _, ok := ParseAgentID("@Antigravity"); !ok {
		t.Fatal("a rejected config replaced the roster")
	}
}

func TestChannelsDoNotWaitOnEachOther(t *testing.T) {
	tmp := t.TempDir()
	mockBin := filepath.Join(tmp, "mock-agent.sh")
	script := `#!/bin/sh
case "$*" in
  *"slow work"*) sleep 30 ;;
esac
printf '{"type":"result","result":"done"}\n'
`
	if err := os.WriteFile(mockBin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_CLAUDE_BIN", mockBin)

	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := NewManager(st, tmp)
	defer mgr.Shutdown()
	slow, err := st.EnsureChannel("slow", "")
	if err != nil {
		t.Fatal(err)
	}
	quick, err := st.EnsureChannel("quick", "")
	if err != nil {
		t.Fatal(err)
	}
	claude := AgentID("claude")

	if _, _, err := mgr.EnqueueHumanMessage(slow.ID, "@claude slow work"); err != nil {
		t.Fatal(err)
	}
	for deadline := time.Now().Add(5 * time.Second); !mgr.Busy(slow.ID) && time.Now().Before(deadline); {
		time.Sleep(10 * time.Millisecond)
	}
	if _, _, err := mgr.EnqueueHumanMessage(quick.ID, "@claude hello"); err != nil {
		t.Fatal(err)
	}
	replied := func() bool {
		msgs, _ := st.ListMessages(quick.ID, 10)
		return len(msgs) == 2 && msgs[1].Sender == "CLAUDE"
	}
	for deadline := time.Now().Add(5 * time.Second); !(replied() && !mgr.Busy(quick.ID)) && time.Now().Before(deadline); {
		time.Sleep(10 * time.Millisecond)
	}
	if !replied() {
		t.Fatal("the quick channel waited on the turn running in the slow channel")
	}
	if !mgr.Busy(slow.ID) || mgr.Busy(quick.ID) {
		t.Fatalf("Busy(slow) = %v, Busy(quick) = %v; want true, false", mgr.Busy(slow.ID), mgr.Busy(quick.ID))
	}
	if mgr.Cancel(claude, quick.ID) {
		t.Fatal("canceling in the quick channel stopped work in another channel")
	}
	if snap := mgr.Snapshot(claude); snap.State != StateRunning || snap.ChannelName != "slow" {
		t.Fatalf("snapshot = %s in %q, want running in slow", snap.State, snap.ChannelName)
	}
	if !mgr.Cancel(claude, slow.ID) {
		t.Fatal("Cancel found nothing to stop in the slow channel")
	}
}

func TestIssueChannelFollowsItsIssue(t *testing.T) {
	tmp := t.TempDir()
	mockBin := filepath.Join(tmp, "mock-agent.sh")
	if err := os.WriteFile(mockBin, []byte("#!/bin/sh\nprintf '{\"type\":\"result\",\"result\":\"done\"}\\n'\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FACTORY_CLAUDE_BIN", mockBin)
	st, err := store.Open(filepath.Join(tmp, "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := NewManager(st, tmp)
	defer mgr.Shutdown()

	issue, err := st.CreateIssue(IssueKey, store.Issue{Type: "story", Title: "Password reset", Status: Statuses[0]}, "tester")
	if err != nil {
		t.Fatal(err)
	}
	ch, err := st.EnsureChannel(issue.Channel, "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := st.UpdateIssue(issue.Key, map[string]string{"branch": "feat/password-reset"}, "tester"); err != nil {
		t.Fatal(err)
	}
	if _, _, err := mgr.EnqueueHumanMessage(ch.ID, "@claude start"); err != nil {
		t.Fatal(err)
	}
	bound := func() string {
		got, _ := st.GetChannel(ch.Name)
		return got.Branch
	}
	for deadline := time.Now().Add(5 * time.Second); bound() == "" && time.Now().Before(deadline); {
		time.Sleep(10 * time.Millisecond)
	}
	if bound() != "feat/password-reset" {
		t.Fatalf("channel branch = %q, want the branch recorded on the issue after the channel was opened", bound())
	}
	if got := fullPrompt(AgentID("claude"), ch, nil); !strings.Contains(got, "Issue: "+issue.Key+".") {
		t.Fatalf("prompt does not name the channel's issue:\n%s", got)
	}
	for _, name := range []string{"general", "other-12-thing", "release-notes"} {
		if key := issueKey(name); key != "" {
			t.Fatalf("issueKey(%q) = %q, want none", name, key)
		}
	}
}
