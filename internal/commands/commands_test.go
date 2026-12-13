package commands

import (
	"path/filepath"
	"strings"
	"testing"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
)

func TestExecute(t *testing.T) {
	st, err := store.Open(filepath.Join(t.TempDir(), "factory.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	mgr := agents.NewManager(st, t.TempDir())
	defer mgr.Shutdown()
	events, unsub := mgr.Subscribe()
	defer unsub()
	general, _ := st.GetChannel("general")

	changed := func() bool {
		t.Helper()
		got := false
		for {
			select {
			case ev := <-events:
				got = got || ev.Kind == agents.EventChannelsChanged
			default:
				return got
			}
		}
	}

	if r := Execute(st, mgr, general, "/help"); !r.OpenHelp || r.IsError {
		t.Fatalf("/help = %+v", r)
	}

	if r := Execute(st, mgr, general, "/new"); !r.IsError {
		t.Fatalf("/new without a name should fail: %+v", r)
	}
	r := Execute(st, mgr, general, "/new Feat/Auth feat/auth")
	feat, err := st.GetChannel("feat-auth")
	if err != nil || r.IsError || r.ChannelID != feat.ID || feat.Branch != "feat/auth" || !changed() {
		t.Fatalf("/new = %+v, channel = %+v, err = %v", r, feat, err)
	}

	if r := Execute(st, mgr, feat, "/branch none"); r.IsError || !changed() {
		t.Fatalf("/branch none = %+v", r)
	}
	if got, _ := st.GetChannel("feat-auth"); got.Branch != "" {
		t.Fatalf("branch not cleared: %+v", got)
	}
	if r := Execute(st, mgr, feat, "/branch"); r.IsError || !strings.Contains(r.Message, "feat/auth") {
		t.Fatalf("/branch (show) = %+v", r) // feat is the stale pre-clear copy the UI passed in
	}

	if on, hops := mgr.RelayConfig(); !on || hops != 40 {
		t.Fatalf("default relay = (%v, %d), want (true, 40)", on, hops)
	}
	if r := Execute(st, mgr, general, "/relay on 20"); r.IsError {
		t.Fatalf("/relay on 20 = %+v", r)
	}
	changed()
	if r := Execute(st, mgr, general, "/relay off 1"); r.IsError || !changed() {
		t.Fatalf("/relay off 1 = %+v", r)
	}
	if on, hops := mgr.RelayConfig(); on || hops != 1 {
		t.Fatalf("relay = (%v, %d), want (false, 1)", on, hops)
	}
	for _, bad := range []string{"/relay maybe", "/relay on 201", "/relay on -1", "/relay on 2x"} {
		if r := Execute(st, mgr, general, bad); !r.IsError {
			t.Fatalf("%s should fail: %+v", bad, r)
		}
	}
	if on, hops := mgr.RelayConfig(); on || hops != 1 {
		t.Fatalf("invalid /relay changed config to (%v, %d)", on, hops)
	}

	if r := Execute(st, mgr, general, "/stop"); r.IsError || !strings.Contains(r.Message, "Canceled 0") {
		t.Fatalf("/stop = %+v", r)
	}
	if r := Execute(st, mgr, general, "/stop codex"); r.IsError || !strings.Contains(r.Message, "idle") {
		t.Fatalf("/stop codex = %+v", r)
	}
	if r := Execute(st, mgr, general, "/stop nobody"); !r.IsError {
		t.Fatalf("/stop nobody should fail: %+v", r)
	}

	if err := st.UpsertSession(feat.ID, "claude", "sess-1", 0); err != nil {
		t.Fatal(err)
	}
	if r := Execute(st, mgr, feat, "/reset nobody"); !r.IsError {
		t.Fatalf("/reset nobody should fail: %+v", r)
	}
	if r := Execute(st, mgr, feat, "/reset claude"); r.IsError {
		t.Fatalf("/reset claude = %+v", r)
	}
	if sess, _ := st.GetSession(feat.ID, "claude"); sess.SessionID != "" {
		t.Fatalf("session not reset: %+v", sess)
	}

	if r := Execute(st, mgr, general, "/close"); !r.IsError || r.Message != ErrGeneralChannel.Error() {
		t.Fatalf("/close on #general = %+v", r)
	}
	changed()
	if r := Execute(st, mgr, feat, "/close"); r.IsError || !r.ReloadChannels || !changed() {
		t.Fatalf("/close = %+v", r)
	}
	if chs, _ := st.ListChannels(); len(chs) != 1 {
		t.Fatalf("channel not archived: %+v", chs)
	}

	if r := Execute(st, mgr, general, "/bogus"); !r.IsError {
		t.Fatalf("/bogus should fail: %+v", r)
	}
}
