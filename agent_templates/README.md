# Agent Role Templates

Starter role guides for a six-station Beltwright (`factory`) team. Copy the files you want into `<your-factory>/agents/` (or paste them into **Config → Agents & Instructions** in the web console).

## Production line

| Station | Handle | Role | Template | Default CLI |
|---|---|---|---|---|
| 01 | `@steven` | Product, Architecture & Planning | [steven.md](steven.md) | `agy` |
| 02 | `@maria` | UI/UX & Design Systems | [maria.md](maria.md) | `claude` |
| 03 | `@sam` | Builder (Engineering) | [sam.md](sam.md) | `claude` |
| 04 | `@frank` | QA Engineer (Review, Test & PRs) | [frank.md](frank.md) | `codex` |
| 05 | `@ryan` | Security & Compliance Engineer | [ryan.md](ryan.md) | `claude` |
| 06 | `@scott` | Site Reliability Engineer | [scott.md](scott.md) | `claude` |

Story flow: `@steven` → `@maria` *(UI stories)* → `@sam` → `@frank` → `@maria` *(UI verification)* → `@ryan` → `@scott` → `@steven` → sponsor manual validation → `@frank` *(opens PRs)* → sponsor merge → `@steven` *(closes & `factory down`)*.

## Matching `factory.json` `agents` block

```json
{
  "agents": [
    {
      "id": "steven",
      "cli": "agy",
      "role": "Product, Architecture and Planning",
      "guide": "agents/steven.md",
      "can": ["create", "set", "link", "rank", "move", "memory:project", "memory:supersede", "memory:quarantine"],
      "memory_kinds": ["decision", "ruling"],
      "hand_off": "When a UI story is ready to start, end with @maria; for non-UI stories or rework, end with @sam. After sponsor validation passes, end with @frank to open PRs. When a story is ready for sponsor validation or needs a sponsor decision, mention nobody."
    },
    {
      "id": "maria",
      "cli": "claude",
      "role": "UI/UX and Design Systems",
      "guide": "agents/maria.md",
      "sees_changes": true,
      "can": ["set", "memory:project"],
      "memory_kinds": ["ruling", "decision"],
      "hand_off": "When Studio designs pass design_audit and /ux-heuristics and are ready to build, comment on the issue and end with @sam. For missing requirements or contract gaps, end with @steven. After verifying a UI build with /ux-heuristics, taste-skill, or /jury, send findings to @sam or clean sign-off to @frank. For sponsor design decisions, mention nobody."
    },
    {
      "id": "sam",
      "cli": "claude",
      "role": "Engineering",
      "guide": "agents/sam.md",
      "can": ["move:In Progress", "memory:project"],
      "memory_kinds": ["reuse", "pitfall", "ruling"],
      "hand_off": "When your implementation or fixes pass self-check and factory gates, comment on the issue and end with @frank. For requirements or contract gaps end with @steven; for UI design gaps end with @maria; for infra/SRE questions end with @scott; for security or compliance questions end with @ryan."
    },
    {
      "id": "frank",
      "cli": "codex",
      "role": "QA Engineer",
      "guide": "agents/frank.md",
      "sees_changes": true,
      "can": ["move:In Progress", "memory:project"],
      "memory_kinds": ["ruling", "pitfall", "decision"],
      "hand_off": "With code or test findings, comment on the issue and end with @sam. On UI stories needing visual sign-off after functional QA passes, end with @maria. When QA passes cleanly, comment and end with @ryan. After opening PRs on Steven's instruction, post the PR URLs for the sponsor and mention nobody."
    },
    {
      "id": "ryan",
      "cli": "claude",
      "role": "Security and Compliance",
      "guide": "agents/ryan.md",
      "sees_changes": true,
      "can": ["move:In Progress", "memory:project"],
      "memory_kinds": ["ruling", "pitfall", "decision"],
      "hand_off": "With blocking security, privacy, or compliance findings in code, write security_findings.md in the worktree, comment on the issue, and end with @sam. If a requirement or contract itself is unsafe or non-compliant, end with @steven. When security and compliance pass cleanly, comment and end with @scott."
    },
    {
      "id": "scott",
      "cli": "claude",
      "role": "Site Reliability Engineer",
      "guide": "agents/scott.md",
      "sees_changes": true,
      "can": ["move:In Progress", "memory:project"],
      "memory_kinds": ["ruling", "pitfall", "decision"],
      "hand_off": "Author or update operational docs directly on the story branch when needed. With code, migration, or infra-config findings, comment on the issue and end with @sam. For security concerns end with @ryan. When production readiness passes, comment on the issue and end with @steven."
    }
  ]
}
```
