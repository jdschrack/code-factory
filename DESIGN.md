# Design

The web console in `internal/web/static/`. Vanilla HTML, CSS and JavaScript, embedded with
`go:embed`, plus the self-contained Lit Design Studio bundle (`studio.js`, built from
`internal/web/studio/`). The content security policy allows only same-origin files, so fonts
and studio styles are self-hosted and there are no external CDN assets.

## Brief

- **Subject:** the operator console of a multi-agent software factory.
- **Audience:** the one person (the sponsor) who runs the agents and merges their work.
- **Job:** make it obvious who is working, what is waiting, and what to do next, so the
  sponsor opens it by choice.
- **Constraints:** any project name, any roster of agents, light, dark and high contrast,
  phone to desktop.

## Concept

Three were considered:

| Concept | Territory | Originality | Fit | Feasible | Portable (lower is better) |
|---|---|---|---|---|---|
| **The line**: agents are stations on a production line | the subject's own metaphor | 4 | 5 | 5 | 2 |
| Control room: dense gauges on black | place | 2 | 3 | 5 | 5 |
| Ledger: a printed log of hand-offs | typographic system | 3 | 3 | 4 | 4 |

Picked the line: it is the only one that says "factory", and the roster order already is the
order of work.

```
Idea:        Work moves left to right along a line of numbered stations, one per agent.
Metaphor:    A factory floor: stations, a belt, a carrier, intake at station 00.
Signature:   The line strip. A belt runs under a station only while its agent works, and a
             carrier travels to each station that starts.
Emotion:     Calm and square when idle; unmistakably busy when something runs.
Motion verb: Advance, then stop square. Fills and names travel in from the left and settle.
Screenshot:  A chat hand-off with the belt running under the next station.
```

**Stillness is a decision.** Nothing moves while every agent is idle, so motion on this page
always means work is happening.

## System

- **Palette (light / dark):** warm alabaster ground `#f5f4f0` / `#111216`, recessed sidebar
  `#efeee9` / `#15171c`, elevated white/charcoal panels `#ffffff` / `#1b1e25`, ink `#18181b` /
  `#f3f4f6`, muted `#5c5c66` / `#989dab`, soft hairline rules `#e4e2db` / `#282c36`, accent
  terracotta orange `#d9480f` / `#ff783d` with warm accent tints for active pills and mentions.
- **Stations:** six hues by roster position, defined in OKLCH with one lightness per theme.
  A station's number and name always travel with its color in soft tinted badges and pills.
- **Type:** self-hosted **Figtree** (variable 300–900, SIL Open Font License) for all interface
  copy, headings, navigation, labels, and badges in natural sentence/title case. Crisp system
  monospace (`ui-monospace`) strictly for code blocks, diffs, terminal output, keys, and tabular
  numbers.
- **Shape & depth:** friendly rounded radii (`6px` pills/tags, `8px` controls/inputs, `12px`
  cards/columns/tables, `16px` dialogs), subtle elevation shadows, and translucent backdrop blur
  on modal dialogs.
- **Motion:** one ease `cubic-bezier(.2, .8, .2, 1)`, 150ms for hover/focus/color, 260ms for
  dialogs and toasts. Stillness when idle; all motion turns off under reduced motion.
- **Interaction:** tactile hover tint and subtle elevation on cards and buttons, pill-tray
  segmented controls, soft accent focus rings, and backdrop light-dismiss on dialogs.

## Layout

```
desktop                                   phone
+------+--------------------------------+ +----------------------+
| rail | 00 YOU | 01 .. | 02 .. | 03 .. | | 00 | 01 | 02 > (line)|
|      +--------------------------------+ +----------------------+
| 1-5  | screen header ________________ | | screen               |
|      | screen                         | |                      |
| live |                                | +----------------------+
+------+--------------------------------+ | Chat Board Agents .. |
                                          +----------------------+
```

- **Chat:** channel list, feed with numbered station marks and hand-off tags, live cards for working agents, composer with mention chips and a wake preview, and a story rail (issue, changes, relay) on wide screens.
- **Board:** ruled columns in backlog order with search, priority, bug and epic filters; the done column collapses; drag a card to change its status.
- **Agents:** one tab per agent: usage bars, state, live log.
- **Runs:** totals in the header (including uncached tokens) over a sticky-header table with injected memory links. Headings sort; the row under them filters.
- **Changes:** workspace, repository and text filters over a file tree, beside a split or unified diff with viewed marks.
- **Memory:** searchable table of canonical event-derived memories with scope/kind filters, clickable provenance links back to chat, and reinforce/supersede/quarantine controls.
- **Design:** built-in Lit Design Studio canvas (`design/studio/*.design.json`) with freeform and auto-layout artboards, reusable Lit components and shared blocks, prototype preview, Lit/HTML/CSS export, accessibility/token audit, collaborative canvas pins, and live MCP sync (`factory design-mcp`).
- **Config:** visual configuration editor for agents, per-agent role instructions (`agents/<id>.md`), shared team rules (`AGENTS.md`), auto-detected and custom coding-agent CLI binaries, repositories, board columns, and live reload without restarting.
- **Terminal:** interactive PTY host shells (`Alt+9`) with multi-session tabs, working-directory presets (factory root, repos, worktrees), ANSI/xterm TUI rendering, and live resize.

Empty screens say what to do next and offer the control to do it.
