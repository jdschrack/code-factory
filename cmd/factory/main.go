package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/jdschrack/code-factory/internal/agents"
	"github.com/jdschrack/code-factory/internal/design"
	"github.com/jdschrack/code-factory/internal/memory"
	"github.com/jdschrack/code-factory/internal/store"
	"github.com/jdschrack/code-factory/internal/web"
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)
		os.Exit(1)
	}
}

func run(args []string) error {
	root := resolveFactoryRoot()
	defaultDB := filepath.Join(root, ".factory", "factory.db")
	if len(args) == 0 || args[0] == "-h" || args[0] == "--help" || args[0] == "help" {
		fmt.Print(usage)
		return nil
	}
	cmd, rest := args[0], args[1:]
	// The MCP server needs the roster to name FACTORY_AGENT, but still runs without a factory.json.
	if cmd == "memory-mcp" {
		if cfg, err := agents.LoadConfig(root); err == nil {
			if err := agents.Use(cfg); err != nil {
				return err
			}
		} else if !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	switch cmd {
	case "init":
		return runInit(root)
	case "post":
		return runPost(rest, defaultDB)
	case "read":
		return runRead(rest, defaultDB)
	case "channels":
		return runChannels(rest, defaultDB)
	case "memory-mcp":
		fs := flag.NewFlagSet("memory-mcp", flag.ContinueOnError)
		dbPath := fs.String("db", defaultDB, "SQLite database path")
		if err := fs.Parse(rest); err != nil {
			return err
		}
		st, err := store.Open(*dbPath)
		if err != nil {
			return err
		}
		defer st.Close()
		ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
		defer stop()
		return memory.ServeMCP(ctx, st, os.Stdin, os.Stdout)
	case "design-mcp":
		ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
		defer stop()
		return design.ServeMCP(ctx, design.NewStore(root), os.Stdin, os.Stdout)
	}

	cfg, err := agents.LoadConfig(root)
	if err != nil && cmd == "serve" && errors.Is(err, os.ErrNotExist) {
		// Allow starting the web console in a fresh directory so the user can configure everything in the UI.
		_ = json.Unmarshal([]byte(starterConfig), &cfg)
		err = nil
	}
	if err == nil {
		err = agents.Use(cfg)
	}
	if err != nil {
		return err
	}
	switch cmd {
	case "serve":
		return runServe(rest, root, defaultDB)
	case "issue":
		return runIssue(rest, defaultDB, os.Stdout)
	case "memory":
		return runMemory(rest, defaultDB, os.Stdout)
	case "up":
		return runWorktree(upScript, rest, root, os.Stdout)
	case "down":
		return runWorktree(downScript, rest, root, os.Stdout)
	case "gates":
		return runGates(rest, root, defaultDB, os.Stdout)
	case "metrics":
		return runMetrics(rest, defaultDB, os.Stdout)
	case "audit":
		return runAudit(rest, root, os.Stdout)
	case "check-config":
		return agents.CheckConfig(root)
	default:
		return fmt.Errorf("unknown subcommand %q; run `factory help`", cmd)
	}
}

func flagSet(fs *flag.FlagSet, name string) bool {
	set := false
	fs.Visit(func(f *flag.Flag) { set = set || f.Name == name })
	return set
}

const usage = `factory: a multi-agent software factory with a local web UI, chat and issue board

Run it from a directory that holds factory.json (or any directory below it).

  factory init
      Write a starter factory.json here.
  factory serve [--addr 127.0.0.1:7420] [--lan] [--db <path>] [--open] [--unsafe-host]
      Run the coordinator and its web UI, or print the URL of the one already running.
      Agents run without permission prompts, so it only starts inside a sandbox
      (FACTORY_SANDBOX=1, or a container) unless --unsafe-host is given.
  factory issue <list|show|create|comment|move|set|link|rank|help> ...
  factory memory <query|show|record|supersede|lifecycle|state|rebuild|export|import|help> ...
  factory up <branch>
      Fast-forward each repository's main, then create ./worktrees/<branch>/<slot> for every repo.
  factory down <branch> [--force]
      Remove those worktrees and prune git metadata.
  factory gates <branch>
      Run each changed worktree's gates once per tree state.
  factory post [--channel general] [--as HUMAN] [--db <path>] <message...>
  factory read [--channel general] [--limit 50 | --id <message>] [--db <path>]
  factory channels [--db <path>]
  factory metrics [--format csv|jsonl] [--summary] [db...]
      Export per-issue, per-agent benchmark telemetry, or the arm scorecard.
  factory audit [file...]
      Estimate the static context each agent pays on a fresh session.
      FACTORY_MEMORY_MODE=off|full|lean (or memory.mode) picks the benchmark arm.
  factory memory-mcp [--db <path>]
      Run the stdio JSON-RPC MCP server for canonical memory.
  factory design-mcp
      Run the stdio JSON-RPC MCP server for the built-in Lit Design Studio.
  factory check-config

The web UI binds loopback only. With --lan, --addr may be one LAN address: the page is then
served only to the printed URL, which carries this run's key, and travels as unencrypted HTTP.
`

const starterConfig = `{
  "project": "Beltwright",
  "sponsor": "Sam",
  "issue_key": "EX",
  "repos": [
    {"slot": "app", "path": "../example-app", "gates": "make test"}
  ],
  "agents": [
    {
      "id": "planner", "cli": "claude", "role": "Product and planning",
      "models": ["sonnet", "opus"],
      "can": ["create", "comment", "move", "set", "link", "rank"],
      "hand_off": "When an issue is ready to build, end with @builder. When reviewed work reaches you, check it against the issue and tell Sam how to test it."
    },
    {
      "id": "builder", "cli": "claude", "role": "Engineering",
      "models": ["sonnet", "opus"],
      "can": ["comment", "move:In Progress"],
      "hand_off": "When your change is complete and its gates pass, end with @reviewer."
    },
    {
      "id": "reviewer", "cli": "codex", "role": "Review and test", "sees_changes": true,
      "can": ["comment", "move:In Progress"],
      "hand_off": "With findings, end with @builder and the findings. With none, end with @planner."
    }
  ]
}
`

func runInit(root string) error {
	path := filepath.Join(root, agents.ConfigFile)
	if _, err := os.Stat(path); err == nil {
		return fmt.Errorf("%s already exists", path)
	}
	if err := os.WriteFile(path, []byte(starterConfig), 0o644); err != nil {
		return err
	}
	fmt.Printf("wrote %s; edit it, add .factory/ and worktrees/ to .gitignore, then run `factory check-config`\n", path)
	return nil
}

func sandboxed() bool {
	if os.Getenv("FACTORY_SANDBOX") == "1" {
		return true
	}
	for _, marker := range []string{"/.dockerenv", "/run/.containerenv"} {
		if _, err := os.Stat(marker); err == nil {
			return true
		}
	}
	return false
}

// runtimeInfo is what <db>.runtime.json tells other factory processes about the live coordinator.
type runtimeInfo struct {
	PID   int    `json:"pid"`
	URL   string `json:"url"`
	Entry string `json:"entry"`
}

func runtimePath(dbPath string) string { return dbPath + ".runtime.json" }

// canonicalDB makes every spelling of one database (relative path, symlink) share one lock and runtime file.
// shortcut: a hard link to the database still gets its own lock, lock inside the database if that ever matters.
func canonicalDB(dbPath string) string {
	if abs, err := filepath.Abs(dbPath); err == nil {
		dbPath = abs
	}
	if resolved, err := filepath.EvalSymlinks(dbPath); err == nil {
		return resolved
	}
	// Not created yet: resolve the directory instead.
	if dir, err := filepath.EvalSymlinks(filepath.Dir(dbPath)); err == nil {
		return filepath.Join(dir, filepath.Base(dbPath))
	}
	return dbPath
}

func readRuntime(dbPath string) (runtimeInfo, error) {
	var info runtimeInfo
	raw, err := os.ReadFile(runtimePath(dbPath))
	if err != nil {
		return info, err
	}
	return info, json.Unmarshal(raw, &info)
}

// acquireLock takes the single-coordinator lock; the kernel drops it when the process exits, however it exits.
func acquireLock(dbPath string) (*os.File, error) {
	f, err := os.OpenFile(dbPath+".manager.lock", os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return nil, err
	}
	if err := syscall.Flock(int(f.Fd()), syscall.LOCK_EX|syscall.LOCK_NB); err != nil {
		f.Close()
		if !errors.Is(err, syscall.EWOULDBLOCK) {
			return nil, fmt.Errorf("lock %s: %w", f.Name(), err)
		}
		who := "another coordinator is already running on this database"
		if info, err := readRuntime(dbPath); err == nil {
			who = fmt.Sprintf("a coordinator is already running (pid %d, %s)", info.PID, info.URL)
		}
		return nil, fmt.Errorf("%s; quit it first", who)
	}
	return f, nil
}

// coordinator is the one process that owns the store, the agent manager and the web server.
type coordinator struct {
	st    *store.Store
	mgr   *agents.Manager
	url   string
	entry string
	stop  func()
}

func startCoordinator(root, dbPath, addr string, addrExplicit, lan bool) (*coordinator, error) {
	st, err := store.Open(dbPath)
	if err != nil {
		return nil, err
	}
	// After Open: a symlink to a database that did not exist yet only resolves once SQLite has created it.
	dbPath = canonicalDB(dbPath)
	lock, err := acquireLock(dbPath)
	if err != nil {
		st.Close()
		return nil, err
	}
	if err := st.InterruptStaleRuns(); err != nil {
		lock.Close()
		st.Close()
		return nil, fmt.Errorf("reconcile interrupted chat runs: %w", err)
	}
	c := &coordinator{st: st, mgr: agents.NewManager(st, root)}
	var srv *web.Server
	c.stop = func() {
		os.Remove(runtimePath(dbPath))
		if srv != nil {
			ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
			defer cancel()
			_ = srv.Shutdown(ctx)
		}
		c.mgr.Shutdown()
		lock.Close()
		st.Close()
	}

	srv, err = web.NewServer(st, c.mgr, root, web.Options{Addr: addr, LAN: lan})
	if err != nil && !addrExplicit && errors.Is(err, syscall.EADDRINUSE) {
		srv, err = web.NewServer(st, c.mgr, root, web.Options{Addr: "127.0.0.1:0"})
	}
	if err != nil {
		c.stop()
		return nil, fmt.Errorf("start web UI: %w", err)
	}
	c.url, c.entry = srv.URL(), srv.EntryURL()
	go srv.Serve()
	info, _ := json.Marshal(runtimeInfo{PID: os.Getpid(), URL: c.url, Entry: c.entry})
	if err := os.WriteFile(runtimePath(dbPath), info, 0o600); err != nil {
		c.stop()
		return nil, err
	}
	return c, nil
}

// discover returns the web URL of a live coordinator on this database, if there is one.
func discover(dbPath string) (string, bool) {
	info, err := readRuntime(canonicalDB(dbPath))
	if err != nil || info.URL == "" {
		return "", false
	}
	client := http.Client{Timeout: 500 * time.Millisecond}
	resp, err := client.Get(info.URL + "healthz")
	if err != nil {
		return "", false
	}
	defer resp.Body.Close()
	var health struct {
		OK  bool `json:"ok"`
		PID int  `json:"pid"`
	}
	// The pid check rules out a stale file whose port now belongs to some other program.
	if resp.StatusCode != http.StatusOK || json.NewDecoder(resp.Body).Decode(&health) != nil || !health.OK || health.PID != info.PID {
		return "", false
	}
	return info.Entry, true
}

func runServe(args []string, root, defaultDB string) error {
	fs := flag.NewFlagSet("serve", flag.ContinueOnError)
	addr := fs.String("addr", web.DefaultAddr, "Loopback address for the web UI")
	dbPath := fs.String("db", defaultDB, "SQLite database path")
	open := fs.Bool("open", false, "Open the web UI in the default browser")
	unsafeHost := fs.Bool("unsafe-host", false, "Run agents on this machine without a sandbox")
	lan := fs.Bool("lan", false, "Allow --addr to be one LAN address; traffic is unencrypted HTTP")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if url, ok := discover(*dbPath); ok {
		fmt.Println(url)
		if *open {
			return web.OpenBrowser(url)
		}
		return nil
	}
	if !sandboxed() && !*unsafeHost {
		return errors.New("refusing to start: agents run without permission prompts and this is not a sandbox. Run inside a VM or container with FACTORY_SANDBOX=1, or pass --unsafe-host to accept the risk")
	}

	c, err := startCoordinator(root, *dbPath, *addr, flagSet(fs, "addr"), *lan)
	if err != nil {
		return err
	}
	defer c.stop()
	fmt.Printf("memory mode: %s\n", agents.MemoryMode())
	fmt.Printf("factory web UI: %s (Ctrl+C stops agents and quits)\n", c.entry)
	if *open {
		_ = web.OpenBrowser(c.entry)
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM, syscall.SIGHUP)
	defer stop()
	<-ctx.Done()
	return nil
}

func runPost(args []string, defaultDB string) error {
	fs := flag.NewFlagSet("post", flag.ContinueOnError)
	channel := fs.String("channel", "general", "Channel name")
	sender := fs.String("as", "HUMAN", "Sender display name")
	dbPath := fs.String("db", defaultDB, "SQLite database path")
	if err := fs.Parse(args); err != nil {
		return err
	}

	body, err := readBody(fs.Args())
	if err != nil {
		return err
	}

	st, err := store.Open(*dbPath)
	if err != nil {
		return err
	}
	defer st.Close()

	ch, err := st.EnsureChannel(*channel, "")
	if err != nil {
		return err
	}
	msg, err := st.PostMessage(ch.ID, *sender, body, 0, 0)
	if err != nil {
		return err
	}
	fmt.Printf("[%d] #%s %s (%s)\n", msg.ID, ch.Name, msg.Sender, msg.CreatedAt)
	return nil
}

func runRead(args []string, defaultDB string) error {
	fs := flag.NewFlagSet("read", flag.ContinueOnError)
	channel := fs.String("channel", "general", "Channel name")
	limit := fs.Int("limit", 50, "Max messages to return")
	id := fs.Int64("id", 0, "Print only the message with this ID")
	dbPath := fs.String("db", defaultDB, "SQLite database path")
	if err := fs.Parse(args); err != nil {
		return err
	}

	st, err := store.Open(*dbPath)
	if err != nil {
		return err
	}
	defer st.Close()

	ch, err := st.GetChannel(*channel)
	if err != nil {
		return err
	}
	msgs, err := st.ListMessages(ch.ID, *limit)
	if *id > 0 {
		msgs, err = st.ListMessagesSince(ch.ID, *id-1)
		if len(msgs) > 0 && msgs[0].ID == *id {
			msgs = msgs[:1]
		} else {
			msgs = nil
		}
	}
	if err != nil {
		return err
	}
	for _, m := range msgs {
		fmt.Printf("%s: %s\n\n%s\n\n---\n\n", m.Sender, m.CreatedAt, m.Body)
	}
	return nil
}

func runChannels(args []string, defaultDB string) error {
	fs := flag.NewFlagSet("channels", flag.ContinueOnError)
	dbPath := fs.String("db", defaultDB, "SQLite database path")
	if err := fs.Parse(args); err != nil {
		return err
	}

	st, err := store.Open(*dbPath)
	if err != nil {
		return err
	}
	defer st.Close()

	chs, err := st.ListChannels()
	if err != nil {
		return err
	}
	for _, ch := range chs {
		branch := ch.Branch
		if branch == "" {
			branch = "-"
		}
		fmt.Printf("#%-20s branch=%-24s messages=%d\n", ch.Name, branch, ch.MessageCount)
	}
	return nil
}

func resolveFactoryRoot() string {
	if root := os.Getenv("FACTORY_ROOT"); root != "" {
		return root
	}
	wd, err := os.Getwd()
	if err != nil {
		return "."
	}
	return factoryRootFrom(wd)
}

func factoryRootFrom(wd string) string {
	for dir := wd; ; dir = filepath.Dir(dir) {
		if _, err := os.Stat(filepath.Join(dir, agents.ConfigFile)); err == nil {
			return dir
		}
		if dir == filepath.Dir(dir) {
			return wd
		}
	}
}

func readBody(args []string) (string, error) {
	if len(args) > 0 {
		return strings.Join(args, " "), nil
	}
	stat, err := os.Stdin.Stat()
	if err != nil || (stat.Mode()&os.ModeCharDevice) != 0 {
		return "", errors.New("text required as arguments or via stdin")
	}
	raw, err := io.ReadAll(os.Stdin)
	return string(raw), err
}
