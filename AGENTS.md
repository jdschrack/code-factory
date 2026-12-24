# AGENTS.md

## Issue tracking

- This repository does not use external issue-tracking tools or project-management MCP servers. Do not list, create, move, or comment on issues in external trackers when working in `code-factory`.

## Architecture & conventions

- **Coordinator & CLI:** Go (`cmd/factory`, `internal/agents`, `internal/commands`, `internal/design`, `internal/store`, `internal/web`).
- **Web console:** Embedded vanilla HTML, CSS, and JavaScript in `internal/web/static/` (`go:embed`), plus the Lit Design Studio bundle built from `internal/web/studio/`. Follow the visual system and motion rules in `DESIGN.md`.
- **Security & dependencies:** The web console enforces a strict same-origin Content Security Policy (`default-src 'self'`) and token/host guards on `/api/*`. Do not add external CDN assets, and prefer standard library / platform APIs over new dependencies.

## Verification

- Run `make test` (`internal/web/studio` tests, `gofmt`, `go vet -tags sqlite_fts5 ./...`, and `go test -tags sqlite_fts5 -race ./...`).
- If you modify `internal/web/studio/src/`, rebuild the bundle with `make build-studio`.
