package main

import (
	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/store"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func TestCoordinatorLockDiscoveryAndCleanup(t *testing.T) {
	root := t.TempDir()
	db := filepath.Join(root, "chat.db")

	if _, ok := discover(db); ok {
		t.Fatal("discovered a coordinator before one started")
	}
	c, err := startCoordinator(root, db, "127.0.0.1:0", true, false)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(c.url, "http://127.0.0.1:") || strings.HasSuffix(c.url, ":0/") {
		t.Fatalf("url = %q, want the real bound port", c.url)
	}
	if info, err := os.Stat(runtimePath(db)); err != nil || info.Mode().Perm() != 0o600 {
		t.Fatalf("runtime.json: %v, mode %v", err, info.Mode())
	}

	// `factory serve` attaches to the running coordinator instead of starting a second one.
	if url, ok := discover(db); !ok || url != c.url {
		t.Fatalf("discover = %q, %v; want %q", url, ok, c.url)
	}

	// A second coordinator fails fast and says who holds the lock.
	_, err = startCoordinator(root, db, "127.0.0.1:0", true, false)
	if err == nil {
		t.Fatal("second coordinator started while the lock was held")
	}
	for _, want := range []string{"pid " + strconv.Itoa(os.Getpid()), c.url} {
		if !strings.Contains(err.Error(), want) {
			t.Errorf("lock error %q does not mention %q", err, want)
		}
	}
	if _, ok := discover(db); !ok {
		t.Fatal("the failed second start removed the first coordinator's runtime.json")
	}

	// A symlink to the same database is the same database: same lock, same discovery.
	alias := filepath.Join(t.TempDir(), "alias.db")
	if err := os.Symlink(db, alias); err != nil {
		t.Fatal(err)
	}
	if _, err := startCoordinator(root, alias, "127.0.0.1:0", true, false); err == nil || !strings.Contains(err.Error(), "already running") {
		t.Fatalf("coordinator on a symlinked path: err = %v, want the lock error", err)
	}
	if url, ok := discover(alias); !ok || url != c.url {
		t.Fatalf("discover via symlink = %q, %v; want %q", url, ok, c.url)
	}

	c.stop()
	if _, err := os.Stat(runtimePath(db)); !os.IsNotExist(err) {
		t.Fatalf("runtime.json still present after stop: %v", err)
	}
	if _, ok := discover(db); ok {
		t.Fatal("discovered a stopped coordinator")
	}

	c2, err := startCoordinator(root, db, "127.0.0.1:0", true, false)
	if err != nil {
		t.Fatalf("restart after stop: %v", err)
	}
	c2.stop()
}

// The symlink exists before the database does: whichever spelling starts first, the other must be refused.
func TestSymlinkToNotYetCreatedDatabaseSharesTheLock(t *testing.T) {
	root := t.TempDir()
	db := filepath.Join(root, "chat.db")
	alias := filepath.Join(t.TempDir(), "alias.db")
	if err := os.Symlink(db, alias); err != nil {
		t.Fatal(err)
	}
	c, err := startCoordinator(root, alias, "127.0.0.1:0", true, false)
	if err != nil {
		t.Fatal(err)
	}
	defer c.stop()
	if _, err := startCoordinator(root, db, "127.0.0.1:0", true, false); err == nil || !strings.Contains(err.Error(), "already running") {
		t.Fatalf("coordinator on the real path: err = %v, want the lock error", err)
	}
}

func TestStaleRuntimeFileAndBadAddr(t *testing.T) {
	root := t.TempDir()
	db := filepath.Join(root, "chat.db")
	// Left behind by a killed coordinator: nothing answers on that port.
	if err := os.WriteFile(runtimePath(db), []byte(`{"pid":1,"url":"http://127.0.0.1:1/"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, ok := discover(db); ok {
		t.Fatal("stale runtime.json treated as a live coordinator")
	}
	if _, err := startCoordinator(root, db, "0.0.0.0:7420", true, false); err == nil || !strings.Contains(err.Error(), "loopback") {
		t.Fatalf("non-loopback address: err = %v", err)
	}
	if err := runServe([]string{"--unsafe-host", "--addr", "0.0.0.0:7420", "--db", db}, root, db); err == nil || !strings.Contains(err.Error(), "loopback") {
		t.Fatalf("serve on a non-loopback address: err = %v", err)
	}
}

func TestServeRefusesToRunOutsideASandbox(t *testing.T) {
	if sandboxed() {
		t.Skip("the test itself runs in a sandbox")
	}
	root := t.TempDir()
	db := filepath.Join(root, "factory.db")
	if err := runServe([]string{"--addr", "127.0.0.1:0", "--db", db}, root, db); err == nil || !strings.Contains(err.Error(), "--unsafe-host") {
		t.Fatalf("serve outside a sandbox: err = %v", err)
	}
	t.Setenv("FACTORY_SANDBOX", "1")
	if !sandboxed() {
		t.Fatal("FACTORY_SANDBOX=1 not recognized")
	}
}

func TestIssueCommandsEnforceAgentRights(t *testing.T) {
	db := filepath.Join(t.TempDir(), "factory.db")
	issue := func(agent string, args ...string) (string, error) {
		t.Setenv("FACTORY_AGENT", agent)
		var out strings.Builder
		err := runIssue(append(args[:1:1], append([]string{"--db", db}, args[1:]...)...), db, &out)
		return out.String(), err
	}
	if _, err := issue("claude", "create", "--type", "story", "--title", "Passkeys"); err == nil || !strings.Contains(err.Error(), "may not create") {
		t.Fatalf("claude created an issue: %v", err)
	}
	if out, err := issue("agy", "create", "--type", "story", "--title", "Passkeys", "As a user", "I sign in"); err != nil || !strings.Contains(out, "EX-1 created") {
		t.Fatalf("agy create = %q, %v", out, err)
	}
	if _, err := issue("claude", "move", "EX-1", "Done"); err == nil {
		t.Fatal("claude moved an issue to Done")
	}
	if _, err := issue("claude", "move", "ex-1", "in progress"); err != nil {
		t.Fatalf("claude move to In Progress: %v", err)
	}
	if _, err := issue("claude", "rank", "EX-1"); err == nil {
		t.Fatal("claude ranked an issue")
	}
	if _, err := issue("nobody", "comment", "EX-1", "hi"); err == nil {
		t.Fatal("an unknown agent commented")
	}
	if _, err := issue("claude", "comment", "EX-1", "Built", "it."); err != nil {
		t.Fatal(err)
	}
	if _, err := issue("", "set", "EX-1", "branch", "feat/passkeys"); err != nil {
		t.Fatalf("the sponsor set a field: %v", err)
	}
	out, err := issue("", "show", "EX-1")
	for _, want := range []string{"status: In Progress", "branch: feat/passkeys", "As a user I sign in", "--- CLAUDE:\nBuilt it.", "--- CLAUDE:\nMoved from Backlog to In Progress."} {
		if err != nil || !strings.Contains(out, want) {
			t.Errorf("show lacks %q (err %v) in:\n%s", want, err, out)
		}
	}
	if out, _ := issue("", "list", "--status", "Done"); out != "" {
		t.Fatalf("list --status Done = %q", out)
	}
}

func TestGatesRunOncePerTreeState(t *testing.T) {
	root := t.TempDir()
	dir := filepath.Join(root, "worktrees", "feat", "api")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	sh := func(args ...string) {
		t.Helper()
		if _, err := git(dir, []string{"GIT_AUTHOR_NAME=t", "GIT_AUTHOR_EMAIL=t@example.com", "GIT_COMMITTER_NAME=t", "GIT_COMMITTER_EMAIL=t@example.com"}, args...); err != nil {
			t.Fatalf("git %v: %v", args, err)
		}
	}
	sh("init", "-q", "-b", "main")
	sh("commit", "-q", "--allow-empty", "-m", "base")
	gates := func() (string, error) {
		var out strings.Builder
		err := runGates([]string{"feat"}, root, "", &out)
		return out.String(), err
	}
	if out, err := gates(); err != nil || !strings.Contains(out, "SKIP api: identical to main") {
		t.Fatalf("unchanged tree = %q, %v", out, err)
	}
	if err := os.WriteFile(filepath.Join(dir, "new.txt"), []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	first, err := gates()
	if err != nil || !strings.HasPrefix(first, "PASS api tree ") {
		t.Fatalf("first run = %q, %v", first, err)
	}
	if again, err := gates(); err != nil || !strings.Contains(again, "stored result") {
		t.Fatalf("second run = %q, %v", again, err)
	}
	if status, _ := git(dir, nil, "status", "--porcelain"); status != "?? new.txt" {
		t.Fatalf("gates touched the real index: %q", status)
	}
	if _, err := runGatesErr(root, "missing"); err == nil {
		t.Fatal("a branch with no worktrees passed")
	}
}

func runGatesErr(root, branch string) (string, error) {
	var out strings.Builder
	err := runGates([]string{branch}, root, "", &out)
	return out.String(), err
}

func TestFactoryRootFromWorktree(t *testing.T) {
	root := t.TempDir()
	service := filepath.Join(root, "worktrees", "feat", "story", "api")
	if err := os.MkdirAll(service, 0o755); err != nil {
		t.Fatal(err)
	}
	if got := factoryRootFrom(service); got != service {
		t.Fatalf("without a config the root should be the working directory, got %s", got)
	}
	if err := os.WriteFile(filepath.Join(root, "factory.json"), []byte("{}"), 0o644); err != nil {
		t.Fatal(err)
	}
	if got := factoryRootFrom(service); got != root {
		t.Fatalf("wrong factory root: %s", got)
	}
}

func TestStarterConfigIsValid(t *testing.T) {
	root := t.TempDir()
	if err := runInit(root); err != nil {
		t.Fatal(err)
	}
	if err := runInit(root); err == nil {
		t.Fatal("init overwrote an existing config")
	}
	t.Cleanup(func() { _ = agents.Use(agents.TestConfig()) })
	cfg, err := agents.LoadConfig(root)
	if err == nil {
		err = agents.Use(cfg)
	}
	if err != nil || agents.IssueKey != "EX" || len(agents.AllAgents) != 3 {
		t.Fatalf("starter config: %v", err)
	}
}

func TestCoordinatorReconcilesOnlyRunsLeftByPreviousCoordinator(t *testing.T) {
	root := t.TempDir()
	path := filepath.Join(root, "chat.db")
	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	ch, err := st.GetChannel("general")
	if err != nil {
		st.Close()
		t.Fatal(err)
	}
	if _, err := st.CreateRun(ch.ID, "agy", 41, 0); err != nil {
		st.Close()
		t.Fatal(err)
	}
	if err := st.Close(); err != nil {
		t.Fatal(err)
	}

	owner, err := startCoordinator(root, path, "127.0.0.1:0", true, false)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.stop()
	if _, err := owner.st.CreateRun(ch.ID, "claude", 42, 0); err != nil {
		t.Fatal(err)
	}
	if contender, err := startCoordinator(root, path, "127.0.0.1:0", true, false); err == nil {
		contender.stop()
		t.Fatal("second coordinator acquired the lock")
	}
	runs, err := owner.st.RecentRuns(2)
	if err != nil || len(runs) != 2 || runs[0].Status != "running" ||
		runs[1].TriggerMsgID != 41 || runs[1].Status != "interrupted" || runs[1].FinishedAt == "" {
		t.Fatalf("recent runs = %+v, %v", runs, err)
	}
}

func TestUpStartsFromLatestOriginMainAndDownRemoves(t *testing.T) {
	work := t.TempDir()
	root := filepath.Join(work, "factory")
	if err := os.MkdirAll(root, 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("GIT_CONFIG_GLOBAL", "/dev/null")
	for _, kv := range []string{"GIT_AUTHOR_NAME=t", "GIT_AUTHOR_EMAIL=t@example.invalid", "GIT_COMMITTER_NAME=t", "GIT_COMMITTER_EMAIL=t@example.invalid"} {
		k, v, _ := strings.Cut(kv, "=")
		t.Setenv(k, v)
	}
	sh := func(args ...string) string {
		t.Helper()
		out, err := git(work, nil, args...)
		if err != nil {
			t.Fatalf("git %v: %v", args, err)
		}
		return out
	}
	for _, repo := range []string{"example-api", "example-ui"} {
		origin := filepath.Join(work, "origin-"+repo+".git")
		sh("init", "--quiet", "--bare", "-b", "main", origin)
		sh("clone", "--quiet", origin, repo)
		sh("-C", repo, "commit", "--quiet", "--allow-empty", "-m", "first")
		sh("-C", repo, "push", "--quiet", "origin", "main")
		sh("clone", "--quiet", origin, "other-"+repo)
		sh("-C", "other-"+repo, "commit", "--quiet", "--allow-empty", "-m", "merged after the primary checkout last pulled")
		sh("-C", "other-"+repo, "push", "--quiet", "origin", "main")
	}
	var out strings.Builder
	if err := runWorktree(upScript, []string{"feat/new"}, root, &out); err != nil {
		t.Fatalf("up: %v\n%s", err, out.String())
	}
	tree := filepath.Join(root, "worktrees", "feat", "new", "api")
	if got, want := sh("-C", tree, "rev-parse", "HEAD"), sh("-C", "origin-example-api.git", "rev-parse", "main"); got != want {
		t.Fatalf("worktree at %s, want the latest origin/main %s", got, want)
	}

	sh("-C", "example-ui", "remote", "set-url", "origin", filepath.Join(work, "missing.git"))
	if err := runWorktree(upScript, []string{"feat/offline"}, root, io.Discard); err == nil {
		t.Fatal("worktrees were created without a successful fetch")
	}
	if _, err := os.Stat(filepath.Join(root, "worktrees", "feat", "offline")); err == nil {
		t.Fatal("a failed fetch left worktrees behind")
	}

	if err := runWorktree(downScript, []string{"feat/new"}, root, io.Discard); err != nil {
		t.Fatalf("down: %v", err)
	}
	if _, err := os.Stat(tree); err == nil {
		t.Fatal("down left the worktree in place")
	}
}
