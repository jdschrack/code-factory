# User guide

Beltwright (the `factory` command, in the `code-factory` repository) runs a team of coding-agent CLIs against your repositories. You write issues and
talk to the team in a chat. The agents plan, build and review, hand work to each other, and stop
when they need your decision. Everything is visible in a local web console.

This guide covers setup, configuration and daily use. For how the console is designed, see
[DESIGN.md](../DESIGN.md).

## Contents

1. [How it works](#1-how-it-works)
2. [Requirements](#2-requirements)
3. [Run it in a sandbox](#3-run-it-in-a-sandbox)
4. [Install](#4-install)
5. [Set up a project](#5-set-up-a-project)
6. [factory.json reference](#6-factoryjson-reference)
7. [Agent instructions](#7-agent-instructions)
8. [Start the coordinator](#8-start-the-coordinator)
9. [The web console](#9-the-web-console)
10. [Issues](#10-issues)
11. [Working a story](#11-working-a-story)
12. [Gates](#12-gates)
13. [Memory modes, audits and benchmarking](#13-memory-modes-audits-and-benchmarking)
14. [Command reference](#14-command-reference)
15. [Environment variables](#15-environment-variables)
16. [Where state lives](#16-where-state-lives)
17. [Security model](#17-security-model)
18. [Troubleshooting](#18-troubleshooting)

## 1. How it works

- **The factory root** is a directory that holds one file, `factory.json`. It names your project,
  your repositories and your team of agents.
- **The coordinator** (`factory serve`) is one long-running process. It starts an agent's CLI when
  the agent is mentioned, records what it says, and serves the web console.
- **Agents** are entries in `factory.json`. Each has a name, a role and a CLI (`claude`, `codex`
  or `agy`). An agent wakes when a message contains `@` and its name.
- **Hand-offs** are mentions written by agents. When the builder ends a reply with `@reviewer`,
  the coordinator wakes the reviewer. This is called the relay.
- **The sponsor** is you: the person the agents stop and ask. Agents cannot merge or deploy.
- **Issues** live on a built-in board. Agents read and update them with the `factory issue`
  command, within the rights you give them.
- **Worktrees** keep agent work off your main checkouts. Each story gets a branch and one git
  worktree per repository under `worktrees/<branch>/`.

## 2. Requirements

- Linux or macOS, with `bash` and `git`.
- Go and a C compiler to build (the SQLite driver uses cgo).
- At least one agent CLI installed and signed in: `claude`, `codex` or `agy`.
- A sandbox to run it in. See the next section.

## 3. Run it in a sandbox

Agents run with their permission prompts turned off. They can run any command and read any file
the coordinator's user can. `factory serve` therefore refuses to start unless one of these is
true:

- it is running inside a container (it finds `/.dockerenv` or `/run/.containerenv`),
- `FACTORY_SANDBOX=1` is set, which you set inside a VM you built for this,
- you pass `--unsafe-host`, which runs agents directly on your machine.

A VM is the recommended sandbox. Gates that need Docker work inside it without giving agents your
host's Docker socket. Set it up like this:

1. Give the VM fresh clones of your repositories.
2. Use a Git token scoped to those repositories, with no admin rights.
3. Sign in to the agent CLIs inside the VM.
4. Keep your home directory, SSH keys and production credentials out of it.
5. Protect `main` on the remote so nothing merges without you.
6. Forward the web port (7420) to your host's loopback.

## 4. Install

```sh
git clone <this repository>
cd code-factory
make install        # builds and puts `factory` on your PATH
```

`make build` writes `bin/factory` instead. `make test` runs the format check, `go vet` and the
tests.

## 5. Set up a project

```sh
mkdir my-factory && cd my-factory
factory init            # writes a starter factory.json
```

Then:

1. Edit `factory.json`: set the project name, your name as sponsor, your repositories and your
   agents. Section 6 lists every field.
2. Write `AGENTS.md` and, if you want them, one role guide per agent. Section 7 explains these.
3. Add `.factory/` and `worktrees/` to the factory root's `.gitignore`.
4. Check the setup:

   ```sh
   factory check-config
   ```

   It reports role guides that are missing, agent CLIs that do not answer `--version`, and
   repository paths that are wrong.

A typical layout:

```text
workspace/
  my-app/               primary checkout, stays on main
  my-api/               primary checkout, stays on main
  my-factory/           the factory root
    factory.json
    AGENTS.md
    agents/builder.md
    worktrees/          created by `factory up`
    .factory/           state, created by the factory
```

You can run `factory` from the factory root or any directory below it.

## 6. factory.json reference

```json
{
  "project": "Example",
  "sponsor": "Sam",
  "issue_key": "EX",
  "statuses": ["Backlog", "To Do", "In Progress", "In Review", "Done"],
  "repos": [
    {"slot": "app", "path": "../example-app", "gates": "make test"}
  ],
  "agents": [
    {
      "id": "planner", "cli": "claude", "role": "Product and planning",
      "guide": "agents/planner.md",
      "models": ["sonnet", "opus"],
      "can": ["create", "set", "link", "rank", "move"],
      "hand_off": "When an issue is ready to build, end with @builder."
    },
    {
      "id": "builder", "cli": "claude", "role": "Engineering",
      "models": ["sonnet", "opus"],
      "can": ["move:In Progress"],
      "hand_off": "When your change is complete and its gates pass, end with @reviewer."
    },
    {
      "id": "reviewer", "cli": "codex", "role": "Review and test",
      "sees_changes": true,
      "can": ["move:In Progress"],
      "hand_off": "With findings, end with @builder. With none, end with @planner."
    }
  ]
}
```

### Top level

| Field | Meaning |
|---|---|
| `project` | Your project's name. It appears in prompts, in the browser tab and at the top of the console's rail. |
| `sponsor` | Your name. Agents are told to ask this person when they need a decision. |
| `issue_key` | Prefix for issue keys. `EX` gives `EX-1`, `EX-2`. |
| `statuses` | Board columns, in order. Leave it out for Backlog, To Do, In Progress, In Review, Done. The last one counts as finished. |
| `repos` | The repositories the team works on. May be empty. |
| `agents` | The team. Their order is their order on the console's line. |
| `memory` | Optional. `mode` is `off`, `full` (default) or `lean`; see [section 13](#13-memory-modes-audits-and-benchmarking). `cache_ttl_seconds`, `reset_input_tokens`, `brief_max_items` and `brief_max_chars` tune briefs and session resets. |

### repos

| Field | Meaning |
|---|---|
| `slot` | Short name. It becomes the worktree directory: `worktrees/<branch>/<slot>`. |
| `path` | The primary checkout, relative to `factory.json`. It must be a git repository on `main` with an `origin` remote. |
| `gates` | A shell command that must pass before work is handed on, run in the worktree. Optional. |

### agents

| Field | Meaning |
|---|---|
| `id` | The agent's name. `@<id>` wakes it. |
| `cli` | Which CLI runs it: `claude`, `codex` or `agy`. Several agents may share one CLI. |
| `role` | One line saying what the agent is for. Teammates see it. |
| `guide` | Path to the agent's role guide, relative to `factory.json`. Optional. |
| `models` | Models you may choose for this agent in the console. The first is the default. Leave it out to let the CLI choose. |
| `hand_off` | In words, who acts next and when. It is sent to the agent with every wake. |
| `aliases` | Other names that also wake the agent. |
| `sees_changes` | When true, the agent gets a summary of the current diff with each wake. Useful for reviewers. |
| `can` | The agent's rights on issues. See below. |

### Issue rights

Every agent may list, read and comment. `can` adds more:

| Right | Allows |
|---|---|
| `create` | Create issues. |
| `set` | Change title, description, priority, parent or branch. |
| `link` | Link two issues. |
| `rank` | Reorder the backlog. |
| `move` | Move an issue to any status. |
| `move:<Status>` | Move an issue to that status only, for example `move:In Progress`. |
| `*` | All of the above. |

You are not limited: from the terminal or the console you may do anything.

## 7. Agent instructions

The coordinator tells each agent which instruction files to read at the start of a session, and
again when one changes. It looks for up to three kinds:

| File | Read by | Use it for |
|---|---|---|
| `AGENTS.md` in the factory root | every agent | Shared rules: the workflow, code rules, what needs the sponsor. |
| The agent's `guide` | that agent | What this role owns, what it must not touch, how it hands off. |
| `worktrees/<branch>/<slot>/AGENTS.md` | every agent, when the channel has a branch | Rules of one repository: build commands, layers, gates. This is the `AGENTS.md` committed in that repository. |

A file that does not exist is skipped. A `guide` that is set but missing is reported by
`factory check-config`.

The agent CLIs also load their own files as they always do, for example `CLAUDE.md` for `claude`.

The coordinator adds a short block of its own to every wake: who the teammates are, the agent's
`hand_off` line, how mentions work, how to use `factory issue`, and a reply style (answer first,
numbered steps, one next action). You do not need to repeat those in your files.

### Writing a good hand-off line

- Name exactly one next agent per outcome: "With findings, end with @builder. With none, end
  with @planner."
- Say when to stop: "When the work meets the issue, tell Sam how to test it and mention nobody."
- A name without the `@` wakes nobody. Agents are told this, and your guides should use it when
  they only refer to a teammate.

## 8. Start the coordinator

```sh
factory serve --open
```

It prints the console's URL, by default `http://127.0.0.1:7420/`. `Ctrl+C` stops the agents and
quits. Only one coordinator runs per factory root: a second `factory serve` prints the URL of the
one already running.

| Flag | Meaning |
|---|---|
| `--addr <ip:port>` | Address to listen on. Default `127.0.0.1:7420`. |
| `--open` | Open the console in your browser. |
| `--lan` | Allow `--addr` to be one LAN address. See below. |
| `--unsafe-host` | Start outside a sandbox. |
| `--db <path>` | Use a different database file. |

### Reaching it from another machine

The console listens on loopback only. Two ways to reach it from elsewhere:

- **SSH forwarding (preferred):** `ssh -L 7420:127.0.0.1:7420 <host>`, then open
  `http://127.0.0.1:7420/`.
- **`--lan`:** `factory serve --lan --addr 192.0.2.10:7420` binds that one address. The page is
  served only to the URL that `serve` prints, which carries a key for that run. The connection is
  plain HTTP, so anyone who can read the traffic or the URL can start agents. Use it only on a
  network you trust. Wildcard addresses and host names are refused.

## 9. The web console

The left rail switches screens and shows live counts. `Alt+1` to `Alt+8` do the same.

### The line

The strip across the top has one station per agent, in roster order, with you at station 00.
Each shows what the agent is doing. A striped belt moves under a station only while that agent
is working, so if nothing moves, nothing is running. Select a station to open that agent.

### Chat

- **Channels** are on the left. `#general` always exists. Use one channel per story.
- **Wake an agent** by writing `@name` in a message. `@all` wakes everyone. The chips under the
  message box insert a mention for you.
- `Enter` sends. `Shift+Enter` adds a line.
- **Branch** binds the channel to a git branch. Agents woken in that channel are given that
  branch's worktrees to work in.
- **Archive** closes the channel and keeps its history. Creating a channel with the same name
  reopens it.

Slash commands, typed in the message box:

| Command | Effect |
|---|---|
| `/new <name> [branch]` | Create or reopen a channel and switch to it. |
| `/close` | Archive the current channel and delete its temporary files. Refused while an agent is working or queued in it; other channels do not matter. |
| `/branch <branch>` | Bind the channel to a branch. `/branch none` unbinds it. `/branch` alone shows it. |
| `/relay on\|off [max_hops]` | Turn agent-to-agent hand-offs on or off and set the hop limit. |
| `/stop [agent\|all]` | Cancel an agent, or all of them, in the current channel. The Agents screen cancels an agent in every channel. |
| `/reset [agent\|all]` | Forget the saved CLI session for this channel, so the agent starts fresh. |
| `/help` | Show the commands and keys. |

### The relay and its limit

When an agent's reply mentions a teammate, the coordinator wakes that teammate. Each relayed
wake is one hop. After `max_hops` hops since your last message (40 by default, 200 at most), the
relay stops and a SYSTEM message says so. Send any message to continue. This limit is what stops
two agents handing work back and forth forever.

### Board

- Columns are your statuses. Cards are in backlog order.
- **New issue** creates one. Select a card to open it.
- Drag a card to another column to change its status. In the issue, the Status menu does the
  same from the keyboard.
- In an open issue you can change priority, move it above another issue, add a comment, and see
  its children and links.
- **Open in Chat** creates the issue's channel, bound to its branch if it has one.

### Agents

One tab per agent, with:

- subscription usage, where the CLI reports it,
- the model, which you can change for the agent's next run,
- state, elapsed time, channel, session and queue,
- the live activity log,
- **Cancel** for this agent and **Cancel all**.

### Runs

Recent runs with status, channel, hop, start and finish times and token counts.

- **Sort:** select a column heading. Select it again to reverse the order.
- **Filter:** use the row under the headings. Agent, Status and Channel are lists. Number columns
  take a minimum. Started, Finished and Summary match any part of the text.
- Filters combine. **Clear filters** removes them all.
- The totals in the header count only the rows shown.

On a phone each run is a card. The filters are above the cards; sorting is desktop only.

### Changes

Every file that differs from `main` in each worktree, with a side-by-side diff. The factory root
itself is not listed. `J` and `K` move to the next and previous file.

### Memory

A line under the heading shows the active memory mode. The mode changes what agents are sent and
what they may call; you can browse and edit entries in every mode. See
[section 13](#13-memory-modes-audits-and-benchmarking).

Cross-story canonical memories (`reuse`, `ruling`, `pitfall`, `decision`) backed by SQLite FTS5
with causal provenance links back to the source chat channel and message.

- Search, filter by scope or kind, or toggle **History** to inspect superseded and archived entries.
- Select any entry to inspect its full Markdown body, version history, and provenance, or to
  **Reinforce**, **Supersede**, **Archive**, or **Quarantine** it.
- **Rebuild index** reconstructs the derived FTS5 projection from canonical rows.
- **Cold/reset briefs & cache-aware resets:** On fresh sessions—or automatically when an idle
  session's prompt cache has expired (`cache_ttl_seconds`, default 300s) and its last turn
  exceeded `reset_input_tokens` (default 40,000)—the coordinator injects a bounded canonical brief
  (`work_state` + top scoped memory pointers) instead of paying cold-cache input tokens on an
  oversized transcript. Warm sessions receive cross-channel memory deltas appended at the tail so
  cached prefixes stay intact.

### Design

Built-in Lit Design Studio backed by JSON files under `design/studio/` (`*.design.json`, shared
`blocks.json`, and ephemeral `.session.json` selection state).

- **Canvas & tools:** infinite pan/zoom canvas with responsive frames (`390` to `1440`), independent
  Light / Dark / High Contrast frame themes, Freeform X/Y drawing or Auto-Layout stacks/rows/grids,
  inline text editing, and 4-corner resize handles.
- **Libraries:** reusable document Lit components (`<ui-*>`) with one-click instance sync, plus
  shared workspace blocks editable visually in a dedicated workbench.
- **Prototype & export:** wire click transitions between frames, test them in interactive Prototype
  Preview, run accessibility/touch-target/token audits, and copy generated Lit 3 (`LitElement`) or
  HTML + CSS.
- **Agent collaboration:** drop canvas comment pins and optionally post them to a chat channel to
  wake `@agent` with exact document/frame/node IDs. Connect agents via the `factory design-mcp`
  stdio MCP server; edits made by agents live-reload in the browser over SSE.

### Config

Visual editor for the entire factory configuration — no manual JSON editing required. Saving writes
`factory.json`, `AGENTS.md`, and per-agent role guides (`agents/<id>.md`) atomically and reloads
the coordinator live.

- **Agents & Instructions:** add, reorder, duplicate, or remove agents, set their role, CLI,
  models, hand-off rules, issue/memory permissions, and edit each agent's Markdown role guide inline.
- **CLIs & Binaries:** automatically scans `PATH` and common user bin directories for installed
  coding agent binaries (`claude`, `codex`, `agy`, plus tools like `gemini`, `opencode`, `aider`,
  `goose`, `cline`, `amp`, `kiro`, `copilot`, `cursor-agent`), displays versions and paths, lets you
  test any binary path live, override built-in paths, or register brand-new custom CLIs (`generic`
  argument template or stdin mode).
- **Shared Rules:** edit `<factoryRoot>/AGENTS.md` directly in the console.
- **Project & Repos:** configure project name, sponsor, issue prefix, workflow columns,
  repositories (with live git-path checks), memory/cache tuning, and inspect the generated
  `factory.json`.

## 10. Issues

Types and how they nest:

- An **epic** groups work and has no parent.
- A **story**, **task** or **bug** is one deliverable. Its parent, if any, is an epic.
- A **subtask** needs a story, task or bug as its parent.

Priorities are `low`, `medium`, `high` and `urgent`.

Write acceptance criteria in the description as Given / When / Then. Agents work from the
description, so what is not written there does not get built.

```sh
factory issue create --type epic --title "Account recovery" "People who lose access can get back in."
factory issue create --type story --title "Password reset by email" --parent EX-1 --priority high \
  "Given a registered address, when a reset is requested, then a single-use link arrives."
factory issue list
factory issue list --status "In Progress" --json
factory issue show EX-2
factory issue comment EX-2 "Mail only, no SMS."
factory issue move EX-2 "In Progress"
factory issue set EX-2 branch feat/password-reset
factory issue link EX-4 blocks EX-2
factory issue rank EX-4 --before EX-2
```

- A description or comment can also come from standard input.
- `rank` without `--before` moves the issue to the bottom.
- Link types are `blocks`, `relates` and `duplicates`.
- Every status change is recorded as a comment with who made it.

Agents use the same commands. The coordinator tells `factory issue` which agent is calling, and
the agent's `can` list decides what is allowed.

## 11. Working a story

1. **Write the issue.** On the board or with `factory issue create`.
2. **Create the worktrees.**

   ```sh
   factory up feat/password-reset
   ```

   For every repository this fetches, fast-forwards `main` to `origin/main`, and creates
   `worktrees/feat/password-reset/<slot>` on that branch. It stops before changing anything if a
   repository is not on `main` or cannot be fast-forwarded. Running it again is safe.
3. **Record the branch** on the issue: `factory issue set EX-2 branch feat/password-reset`.
4. **Open the issue's channel.** In the console, open the issue and choose Open in Chat.
5. **Start the team.** Mention the first agent: `@planner EX-2 is ready, please refine it.`
6. **Watch the line.** Agents hand off to each other. Answer when one asks you something.
7. **Check the work.** Read the diff on the Changes screen and run it yourself.
8. **Merge.** Push the branches and open pull requests with your usual tools. The factory does
   not merge.
9. **Clean up.**

   ```sh
   factory down feat/password-reset
   ```

   This removes the worktrees with git and prunes their metadata. It refuses if a worktree has
   uncommitted changes, unless you pass `--force`. Do not delete `worktrees/` by hand: that
   leaves stale entries in your repositories.

## 12. Gates

A gate is the command in a repository's `gates` field, for example `make test`.

```sh
factory gates feat/password-reset
```

For each repository's worktree on that branch:

- identical to `main`: skipped,
- no `gates` configured: skipped,
- already passed in exactly this state: the stored result is printed and the command is not
  run again,
- otherwise: the command runs in the worktree, and a pass is stored.

The state is a hash of the tracked and untracked files, so any edit makes the gate run again.
Reviewers can cite the stored result instead of repeating a long test run. The command exits
non-zero if any gate fails.

A failed gate prints the last 60 lines of its log. In `lean` memory mode it prints up to 3 failure
lines with their line numbers, the log's length and an artifact ID. Read more with
`factory memory show <MEM-ID> --lines 40:80`. A log that looks like it holds secrets or personal
data, or is over 256 KB, is not offered this way; the output names the log file instead.

## 13. Memory modes, audits and benchmarking

Use these to measure whether the memory layer saves tokens and turns.

### Memory modes

| Mode | Arm | What agents get |
|---|---|---|
| `off` | A, control | No work state, brief, memory updates, memory rules or cache-expiry session reset. `factory memory` and `memory-mcp` refuse them. |
| `full` | B, current | Work state, brief and memory commands. This is the default. |
| `lean` | C, lean | As `full`, with three differences, listed below. |

In `lean` mode:

- **Search is an index.** `factory memory query` and `memory_query` return one line per hit, about
  600 tokens at most. An agent runs `show` for the ones it needs.
- **Gate failures are summarised.** See [section 12](#12-gates).
- **Hand-offs start fresh.** A relayed agent gets a new session with a checkpoint (work state,
  files changed against `main`, the hand-off message) instead of its earlier turns.

Choose the mode in the console under **Config → Project & Repos → Memory & prompt-cache tuning**.
Saving applies it from each agent's next wake. Or set it in `factory.json` and restart
`factory serve`:

```json
"memory": {"mode": "lean"}
```

`FACTORY_MEMORY_MODE=lean factory serve` does the same for one run and overrides the file.
`factory serve` prints the mode it started in.

### Audit the static context

Run this before any benchmark run. It needs no agent and spends no tokens.

```sh
factory audit                                  # the agents in factory.json
factory audit path/to/agent_templates/*.md     # also size these files
```

| Column | Counts |
|---|---|
| `guide` | The agent's role guide. |
| `policies` | `AGENTS.md` in the factory root. |
| `rules` | The block the coordinator adds itself. |
| `brief-max` | The largest memory brief that can be sent. `0` in `off` mode. |

An agent that is not a design or UI role is marked `RED` when these total over 4,000 tokens. Shorten
its guide or `AGENTS.md`, or lower `brief_max_chars`.

The figures are estimates (four bytes per token). They leave out each repository's `AGENTS.md` and
the files and MCP servers the agent CLI loads itself, such as `CLAUDE.md`. The audit prints the size
of the factory's two MCP tool lists separately; you pay for them only if your CLI mounts them.

### Check the prompt cache

A later run in the same session should read mostly from cache. With the `sqlite3` tool installed:

```sh
sqlite3 .factory/factory.db \
  "SELECT id, agent, input_tokens, cached_tokens, first_turn_tokens FROM agent_runs ORDER BY id"
```

`input_tokens` includes `cached_tokens`. If `cached_tokens` stays near zero on later runs, look for
something that changes early in the prompt. Fresh sessions, including every `lean` hand-off, start
cold.

### Run the A/B/C benchmark

**1. Choose the tasks.** Pick 6 to 10 real issues and note each starting commit:

- 2 or 3 single-session bug fixes (the control group),
- 2 or 3 tasks that hand off between agents,
- 2 or 3 tasks likely to fail a gate.

**2. Make one factory directory per arm,** so that no arm sees another's memory. Each needs its own
copy of `factory.json`, `AGENTS.md`, the role guides and the repositories. For arm A:

```sh
mkdir arm-a && cd arm-a
cp ../my-factory/factory.json ../my-factory/AGENTS.md .   # and the role guides
git clone ../my-app app
git -C app switch main
git -C app reset --hard <sha>
git -C app remote set-url origin "$PWD/app"   # stops `factory up` from moving main
```

In `arm-a/factory.json`, set the repository `path` to `app` and `memory.mode` to `off`. Repeat as
`arm-b` with `full` and `arm-c` with `lean`.

**3. Run each arm.** In that arm's directory, for each task, in the same order in every arm:

1. Start `factory serve` and create the issue with the same text in each arm.
2. If the task starts at a different commit from `main`, create its branch first:
   `git -C app branch <branch> <sha>`.
3. Run `factory up <branch>`.
4. In the chat, `/new ex-1-short-title <branch>`. The channel name must start with the issue key,
   or the run is not counted under the issue.
5. Send the same opening message in every arm and answer questions the same way.
6. Make sure the gates ran (`factory gates <branch>`).
7. Move the issue to `Done` if the work is acceptable.
8. Save the diff: `git -C worktrees/<branch>/app diff main > ex-1.diff`. Add new files with
   `git add -N .` first, or they are left out.

Run one arm at a time, so they do not compete for your subscription limits.

**4. Export the results.** `factory metrics` reads the current factory's database, or the ones you
name. Flags go before the database paths.

```sh
factory metrics > arm-a.csv                  # one row per issue and agent
factory metrics --format jsonl
factory metrics --summary .factory/factory.db ../arm-b/.factory/factory.db ../arm-c/.factory/factory.db
```

Run the last command from `arm-a`. It prints a Markdown scorecard with the three arms and the
change from A to C.

### Read the numbers

| Column | Meaning |
|---|---|
| `turns` | LLM round trips. Exact for `claude`. For `codex`, finished commands, tool calls and messages. Not counted for `agy`. |
| `input_tokens_uncached`, `_cache_read`, `_cache_write` | Input, split by how it is billed. |
| `memory_calls` | Memory MCP calls and `factory memory` commands. |
| `memory_only_turns` | Turns that did nothing but use memory. |
| `turn1_context_tokens` | Average size of the first request of a fresh session, as `claude` counted it. `0` for other CLIs. |
| `gate_first_try`, `gate_pass`, `gate_retries` | First attempt passed, latest attempt passed, failed attempts. Empty or `0` if no gate ran. |
| `wall_clock_sec` | Total run time, without the waits between runs. |

The scorecard's **Weighted Token Cost** counts uncached input as 1, cache writes as 1.25, cache reads
as 0.1 and output as 5. Compare arms that use the same CLI and model for each agent.

### Decide what to do next

- **B costs more tokens or turns than A:** read the transcripts. Look first for many
  `memory_only_turns` and for large search results.
- **C is the goal** when it beats A on turns and cost for the hand-off and gate-failure tasks, and
  stays within 5% of A on the bug fixes.
- **C still costs more than A:** cut the memory tools further before building anything on top.

With 6 to 10 tasks, one run each, small differences may be chance. Repeat a task before relying on
a result that is close.

## 14. Command reference

| Command | Purpose |
|---|---|
| `factory init` | Write a starter `factory.json` in this directory. |
| `factory check-config` | Check role guides, agent CLIs and repository paths. |
| `factory serve [--addr] [--lan] [--open] [--unsafe-host] [--db]` | Run the coordinator and console, or print the URL of the one running. |
| `factory issue <list\|show\|create\|comment\|move\|set\|link\|rank\|help>` | Work with issues. |
| `factory memory <query\|show\|record\|update\|supersede\|compress\|decay\|lifecycle\|share\|revoke\|grants\|state\|status\|project\|rebuild\|export\|import\|help>` | Query (hybrid FTS5 `porter` + Snowball TF-IDF/LSA vector, with `--as-of` temporal hydration), record, version, supersede, compress, decay, share via grants, and replay canonical memories. |
| `factory up <branch>` | Create the worktrees for a branch. |
| `factory down <branch> [--force]` | Remove them. |
| `factory gates <branch>` | Run each changed worktree's gates. |
| `factory audit [file...]` | Estimate each agent's static context, and size any files named. |
| `factory metrics [--format csv\|jsonl] [--summary] [db...]` | Export run telemetry, or the arm scorecard. |
| `factory memory show <MEM-ID> --lines <from:to>` | Print part of a long entry, such as a gate log. |
| `factory post [--channel general] [--as HUMAN] <message>` | Add a message to a channel. Agents see it at their next wake. |
| `factory read [--channel general] [--limit 50 \| --id <n>]` | Print a channel's messages. |
| `factory channels` | List channels. |
| `factory design-mcp` | Run the stdio JSON-RPC MCP server for the built-in Lit Design Studio. |
| `factory memory-mcp [--db <path>]` | Run the stdio JSON-RPC MCP server for canonical memory. |
| `factory memory purge <MEM-ID>` | Permanently delete a memory and redact its events. Sponsor only. |
| `factory help` | Show usage. |

## 15. Environment variables

| Variable | Meaning |
|---|---|
| `FACTORY_SANDBOX=1` | Declares that this machine is a sandbox, so `serve` may start. |
| `FACTORY_ROOT` | The factory root, when you run `factory` from outside it. |
| `FACTORY_MEMORY_MODE` | `off`, `full` or `lean`. Overrides `memory.mode`. Gate results count toward the mode they ran under, so use the same value for `serve` and `gates`. |
| `FACTORY_<ID>_BIN` | Run agent `<ID>` through a different executable, for example `FACTORY_BUILDER_BIN=/opt/claude/bin/claude`. |
| `FACTORY_AGENT` | Set by the coordinator when it starts an agent, so `factory issue` and `factory memory` know who is calling. Do not set it yourself. |
| `FACTORY_CHANNEL`, `FACTORY_RUN_ID` | Set by the coordinator during agent turns so `factory memory` records channel and run provenance automatically. |

## 16. Where state lives

Everything the factory writes is in `.factory/` beside `factory.json`:

| Path | Holds |
|---|---|
| `factory.db` | Channels, messages, runs, sessions, issues, comments, links, canonical memories, work states, and FTS5 index (SQLite). |
| `gates/` | Stored gate results and the logs of failed gates. |
| `web.log` | The console server's log. |
| `codex-home/` | A copy of your Codex configuration without its hooks, used for `codex` agents. |

To back up a factory, stop the coordinator and copy `.factory/`. To start over, delete it.

## 17. Security model

Know these before you rely on it:

- **Agents are not confined by the factory.** They run with permission prompts off. The sandbox
  you run the factory in is the boundary.
- **The console is the control surface.** Anyone who can reach it can start agents. It checks a
  per-run token on every request and the `Host` header, and it loads nothing from other origins.
- **Issue rights are a guard rail, not a lock.** `factory issue` trusts the name the coordinator
  passes it. An agent that deliberately changed that name could act as another. Protect what
  matters at the remote: branch protection and scoped tokens.
- **Agents see what the CLI user sees.** Keep secrets and personal data out of the sandbox, the
  issues and the chat.

## 18. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `serve` refuses to start, naming the sandbox | You are not in a container and `FACTORY_SANDBOX` is unset. Run it in a sandbox, or pass `--unsafe-host` if you accept the risk. |
| `refusing to bind "<address>"` | The address is not loopback. Use SSH forwarding, or add `--lan` with one specific IP. |
| `factory.json` not found | Run the command inside the factory root, or set `FACTORY_ROOT`. |
| `check-config` says a CLI version is unavailable | The CLI is not installed, not on `PATH`, or not signed in. Set `FACTORY_<ID>_BIN` if it lives elsewhere. |
| An agent was mentioned and nothing happened | The name was written without `@`, or does not match an `id` or alias. Check the roster on the Agents screen. |
| A hand-off stopped with a SYSTEM message | The hop limit was reached. Send a message to continue, or raise it with `/relay on <hops>`. |
| An agent keeps repeating itself or is confused | `/stop <agent>`, then `/reset <agent>` to give it a fresh session in this channel. |
| `factory up` stops: not on main, or cannot fast-forward | A primary checkout is on another branch or has diverged. Switch it to `main` and pull. |
| `factory down` refuses | A worktree has uncommitted changes. Commit or discard them, or pass `--force`. |
| The console says Reconnecting | The coordinator stopped or restarted. The page reloads itself when it is back. |
| `factory metrics` shows no rows | No run has finished since this version was installed, or you named the wrong database. |
| Gate columns are empty | No gate ran on the channel's branch in that mode. Check that the channel has a branch and that `FACTORY_MEMORY_MODE` matches. |
| An agent says memory is disabled | The mode is `off`. |
| An agent is refused by `factory issue` | Its `can` list lacks that right. The message lists what it may do. |
