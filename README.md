# Beltwright

A multi-agent software factory you run against your own repositories. A coordinator wakes coding-agent
CLIs (`claude`, `codex`, `agy`) by role, relays their hand-offs in a shared chat, tracks work on a built-in
issue board, and serves all of it in a local web UI.

The repository is `code-factory` and the command is `factory`. One file, `factory.json`, names the project, its repositories and the team. Nothing else is project-specific.

## Status

Early. The coordinator, chat, hand-off relay, issue board, event-derived memory (`factory memory-mcp`), Lit Design Studio (`factory design-mcp`), visual Config UI (with CLI binary discovery and custom CLIs), gates and worktree commands work and are tested.
Not built yet: refusing a hand-off until gates pass, opening pull requests and cost per issue.

The [user guide](docs/USER-GUIDE.md) covers setup, configuration and daily use.

## Run it in a sandbox

Agents run with their permission prompts turned off. `factory serve` therefore refuses to start unless it is
inside a container or `FACTORY_SANDBOX=1` is set, which you set in a VM you built for this. `--unsafe-host`
overrides the check.

A VM is the recommended sandbox: gates that need Docker work inside it without handing agents the host's Docker
socket. Give the VM fresh clones, a repository-scoped Git token with no admin rights, and the agent CLI logins.
Keep your home directory, SSH keys and production credentials out of it, protect `main` on the remote, and
forward the web port (7420) to your host's loopback.

The web UI binds loopback by default. `factory serve --lan --addr <ip>:<port>` binds one LAN address instead. The
page is then served only to the URL `serve` prints, which carries that run's key. The connection is plain HTTP,
so anyone who can read the traffic or the URL can start agents: use it only on a network you trust.

## Quick start

```sh
make install                 # puts `factory` on your PATH (needs Go and a C compiler for SQLite)
mkdir my-factory && cd my-factory
factory serve --open         # coordinator + web UI on http://127.0.0.1:7420/ (configure in #config)
```

You can manage agents, role instructions (`agents/<id>.md`), shared rules (`AGENTS.md`), coding-agent CLI binaries, repositories, and board columns directly in the **Config** screen (`Alt+8`), or run `factory init` and `factory check-config` from the terminal.

Work on a story:

```sh
factory issue create --type story --title "Password reset" "Given ... When ... Then ..."
factory up feat/password-reset      # worktrees/feat/password-reset/<slot> for every repo, cut from origin/main
factory gates feat/password-reset   # each changed worktree's gates, once per tree state
factory down feat/password-reset
```

In the web UI, open the issue, choose "Open in Chat", and mention an agent with `@name`.

## factory.json

| Field | Meaning |
|---|---|
| `project`, `sponsor` | Names used in prompts. The sponsor is the person agents stop and ask. |
| `issue_key` | Prefix for issue keys, for example `EX` gives `EX-1`. |
| `statuses` | Board columns in order. Default: Backlog, To Do, In Progress, In Review, Done. |
| `clis[]` | Optional CLI binary definitions (`id`, `label`, `binary`, `protocol`: `claude`/`codex`/`agy`/`generic`, `args`, `prompt_via`, `models`) to override built-in binary paths or add custom coding-agent CLIs. |
| `repos[]` | `slot` (worktree directory name), `path` (the primary checkout, relative to this file), `gates` (shell command run in the worktree). |
| `agents[]` | `id` (the `@name`), `cli` (`claude`, `codex`, `agy`, or any `clis[]` id), `binary` (optional per-agent path override), `role`, `guide` (path to a role guide the agent must read), `models` (first is the default), `hand_off` (who acts next, in words), `aliases`, `sees_changes` (gets a diff summary each turn), `memory_kinds` (preferred memory kinds in briefs), `can` (issue and memory rights). |
| `memory` | Optional `mode` (`off`, `full`, `lean`; see [the user guide](docs/USER-GUIDE.md#13-memory-modes-audits-and-benchmarking)) and tuning for canonical briefs and cache-aware session resets (`cache_ttl_seconds`, `reset_input_tokens`, `brief_max_items`, `brief_max_chars`). |

Issue and memory rights in `can`: `create`, `set`, `link`, `rank`, `move` (any status) or `move:<Status>`, `memory:project`, `memory:supersede`, `memory:quarantine`, `memory:*`, `memory:readonly`, and `*` for all.
Every agent may read/comment on issues, query/show/reinforce memories, and record non-project memories. A person at the terminal or in the web UI may do anything.

Set `FACTORY_<ID>_BIN` to run an agent through a different executable.

## State

Everything the factory writes lives in `.factory/` beside `factory.json`: the SQLite database, gate results,
the web log and the Codex home. Add `.factory/` and `worktrees/` to the project's `.gitignore`.

## Develop

```sh
make test          # studio unit tests, gofmt, go vet, go test -race
make build-studio  # rebuild internal/web/static/studio.js from internal/web/studio/
```

## License

MIT. See [LICENSE](LICENSE). The bundled fonts, Archivo and Martian Mono, are under the SIL Open Font License.
