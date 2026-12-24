package web

import (
	"context"
	"io"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestTerminalPTYInteractiveResizeReplayAndShutdown(t *testing.T) {
	t.Setenv("SHELL", "/bin/sh")
	f := newFixture(t)
	go f.srv.Serve()

	noToken := func(r *http.Request) { r.Header.Del("X-Factory-Token") }
	f.want(http.StatusUnauthorized, "GET", "/api/terminal", "", noToken)
	f.want(http.StatusUnauthorized, "POST", "/api/terminal", `{}`, noToken)
	f.want(http.StatusBadRequest, "POST", "/api/terminal", `{"cwd":"/definitely-does-not-exist-factory"}`)
	f.want(http.StatusNotFound, "POST", "/api/terminal/term-999/input", `{"data":"ls\r"}`)
	f.want(http.StatusNotFound, "DELETE", "/api/terminal/term-999", "")

	initState := f.want(http.StatusOK, "GET", "/api/terminal", "")
	if initState["cwd"] != f.srv.root {
		t.Fatalf("default cwd = %v, want %q", initState["cwd"], f.srv.root)
	}

	created := f.want(http.StatusOK, "POST", "/api/terminal", `{"cols":80,"rows":24}`)["session"].(map[string]any)
	id := created["id"].(string)
	if id == "" || created["cwd"] != f.srv.root {
		t.Fatalf("created session = %v", created)
	}

	// Token in query string alone must be rejected on terminal streams.
	f.want(http.StatusUnauthorized, "GET", "/api/terminal/"+id+"/stream?token="+f.srv.token, "", noToken)

	streamCtx, cancelStream := context.WithCancel(context.Background())
	defer cancelStream()
	req, err := http.NewRequestWithContext(streamCtx, "GET", f.srv.URL()+"api/terminal/"+id+"/stream", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("X-Factory-Token", f.srv.token)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GET stream = %d", resp.StatusCode)
	}

	var (
		mu      sync.Mutex
		out     strings.Builder
		eofSeen bool
	)
	go func() {
		buf := make([]byte, 4096)
		for {
			n, rerr := resp.Body.Read(buf)
			if n > 0 {
				mu.Lock()
				out.Write(buf[:n])
				mu.Unlock()
			}
			if rerr != nil {
				mu.Lock()
				eofSeen = true
				mu.Unlock()
				return
			}
		}
	}()

	waitFor := func(want string) {
		t.Helper()
		deadline := time.Now().Add(5 * time.Second)
		for time.Now().Before(deadline) {
			mu.Lock()
			got := out.String()
			mu.Unlock()
			if strings.Contains(got, want) {
				return
			}
			time.Sleep(15 * time.Millisecond)
		}
		mu.Lock()
		got := out.String()
		mu.Unlock()
		t.Fatalf("timed out waiting for %q in PTY output: %q", want, got)
	}

	// Verify stdin is a genuine controlling TTY and cwd is factoryRoot.
	f.want(http.StatusOK, "POST", "/api/terminal/"+id+"/input", `{"data":"[ -t 0 ] && printf 'TTY_OK:%s\\n' \"$PWD\"\r"}`)
	waitFor("TTY_OK:" + f.srv.root)

	// Verify live PTY resize updates kernel winsize inside the shell.
	f.want(http.StatusOK, "POST", "/api/terminal/"+id+"/resize", `{"cols":132,"rows":43}`)
	f.want(http.StatusOK, "POST", "/api/terminal/"+id+"/input", `{"data":"stty size | tr ' ' 'x'\r"}`)
	waitFor("43x132")

	// Exit with a known status code; stream must hit EOF and status must record exit_code.
	f.want(http.StatusOK, "POST", "/api/terminal/"+id+"/input", `{"data":"exit 7\r"}`)
	for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(15 * time.Millisecond) {
		mu.Lock()
		done := eofSeen
		mu.Unlock()
		if done {
			break
		}
	}
	mu.Lock()
	if !eofSeen {
		mu.Unlock()
		t.Fatal("stream did not close after shell exited")
	}
	mu.Unlock()

	var sessAfter map[string]any
	for deadline := time.Now().Add(3 * time.Second); time.Now().Before(deadline); time.Sleep(15 * time.Millisecond) {
		list := f.want(http.StatusOK, "GET", "/api/terminal", "")["sessions"].([]any)
		sessAfter = list[0].(map[string]any)
		if sessAfter["exited"] == true {
			break
		}
	}
	if sessAfter["exited"] != true || sessAfter["exit_code"] != float64(7) {
		t.Fatalf("exited session = %v, want exited=true exit_code=7", sessAfter)
	}
	f.want(http.StatusConflict, "POST", "/api/terminal/"+id+"/input", `{"data":"echo late\r"}`)

	// Replay from offset=0 on an exited session returns its buffered transcript and closes immediately.
	replayReq, _ := http.NewRequest("GET", f.srv.URL()+"api/terminal/"+id+"/stream?offset=0", nil)
	replayReq.Header.Set("X-Factory-Token", f.srv.token)
	replayResp, err := http.DefaultClient.Do(replayReq)
	if err != nil {
		t.Fatal(err)
	}
	replayBytes, _ := io.ReadAll(replayResp.Body)
	replayResp.Body.Close()
	if !strings.Contains(string(replayBytes), "TTY_OK:"+f.srv.root) || !strings.Contains(string(replayBytes), "43x132") {
		t.Fatalf("replay output missing transcript: %q", string(replayBytes))
	}

	f.want(http.StatusOK, "DELETE", "/api/terminal/"+id, "")
	if rem := f.want(http.StatusOK, "GET", "/api/terminal", "")["sessions"].([]any); len(rem) != 0 {
		t.Fatalf("sessions after DELETE = %v, want empty", rem)
	}

	// An open stream on a live session must not block Server.Shutdown.
	live := f.want(http.StatusOK, "POST", "/api/terminal", `{"cols":80,"rows":24}`)["session"].(map[string]any)["id"].(string)
	liveReq, _ := http.NewRequest("GET", f.srv.URL()+"api/terminal/"+live+"/stream", nil)
	liveReq.Header.Set("X-Factory-Token", f.srv.token)
	liveResp, err := http.DefaultClient.Do(liveReq)
	if err != nil {
		t.Fatal(err)
	}
	defer liveResp.Body.Close()

	shutCtx, cancelShut := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancelShut()
	if err := f.srv.Shutdown(shutCtx); err != nil {
		t.Fatalf("Shutdown with active PTY stream: %v", err)
	}
}
