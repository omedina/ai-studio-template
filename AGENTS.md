# AGENTS.md

Read this file first. It is the vendor-neutral AI entry point (read natively by Claude Code,
Codex, Cursor, and Antigravity; `GEMINI.md` imports this file for Gemini CLI).

## Step -1: Verify repository identity before any writes

The canonical source template is `omedina/ai-studio-template`. It is infrastructure, not a product workspace. Check the actual GitHub repository identity (configured Git origin or connector repository metadata) before interpreting a product request. If the user asks to build a product from the template, create a separate repository using GitHub template generation, then switch to it and verify its identity. If provisioning is unavailable, stop and report that single blocker; never implement the product, initialize, create a product branch, or open a product PR in the source template. Only explicitly requested template maintenance belongs here. A branch of the template is not a new project. Do not infer authorization to modify the template from a product brief.

**If `BOOTSTRAP.md` still exists in the repo root**, this project has not been initialized yet —
read [`BOOTSTRAP.md`](BOOTSTRAP.md) and guide the user through setup first.

Otherwise, **Step 0 before starting, resuming, or merging work**:
1. Read [`STATE.md`](STATE.md) — the auto-maintained Live Studio Whiteboard showing open PR
   file locks (DO NOT overlap them), claimed issues, and the release queue.
2. Run `pnpm agent:status` to inspect live GitHub PRs, claimed issues, and live production
   health vs. `origin/production`.

Before editing, follow the [durable execution protocol](docs/DURABLE_EXECUTION.md).
A remote task branch and draft PR are required; checkpoint after each meaningful edit
and before delegation or expensive tests. Do not wait for token exhaustion.
If coordination is unavailable, stop new implementation. Never report local-only work
as durable. A connector-only agent must perform equivalent GitHub operations.

## Memory lifecycle

Read [memory protocol](docs/memory/README.md), product identity and system orientation. Before task planning use `pnpm memory:context -- "task words"` or read the two memory indexes directly. Resolve applicable ADRs and nested rules separately; memory is advisory. During bootstrap populate product identity from explicit founder intent and set `Status: INITIALIZED` before deleting BOOTSTRAP.md; do not repeat answered questions. Preserve significant discoveries in remote checkpoint notes; consolidate lasting lessons only when useful. Run memory:index and memory:verify after memory edits. No upstream dependency or cross-project publication.

## Operating Model ("AI-Owned, Founder Governed")

Load these references on demand (do not duplicate their rules here):
- [`docs/AGENT_PLAYBOOK.md`](docs/AGENT_PLAYBOOK.md) — 5 authority roles, 3 risk tiers,
  parallel worktree isolation, bounded RSI ratchet, and the `main` → `production` release contract.
- [`docs/PRODUCT_TASTE.md`](docs/PRODUCT_TASTE.md) — Permanent product taste, aesthetic bar,
  and anti-patterns.
- [`docs/EXPERIMENTS.md`](docs/EXPERIMENTS.md) — Append-only institutional memory of verified
  platform gotchas and experiments.
- [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md) — Verified hosting, DB, and CI integrations.

Surface-specific rules live in nested `AGENTS.md` files — read only the one matching your scope:
- [`apps/web/AGENTS.md`](apps/web/AGENTS.md) — Next.js, Vercel, mobile/iOS, and UI invariants.
- [`packages/core/AGENTS.md`](packages/core/AGENTS.md) — Framework-agnostic domain logic rules.

## Architecture Decisions (`docs/adr/`)

Agents are proactively responsible for knowing when an ADR is required *before* implementing.
Draft a new ADR in `docs/adr/` first whenever a change introduces or alters:
- database tables, auth/RLS models, or privacy/write boundaries;
- core cross-package architecture or external protocols;
- release/deployment invariants.

Never edit an accepted ADR in place — draft a superseding ADR instead.

## Commands

Node 22+ and pnpm 10 (`corepack enable`). Do not use `npm`.

```bash
pnpm install
pnpm agent:status
pnpm lint
pnpm typecheck
pnpm verify:arch
pnpm test
pnpm build
```

## Non-Negotiables

- Never commit secrets, API keys, or `.env` files.
- Never push directly to `production` — always promote via **Actions → Release to Production**
  (`.github/workflows/release.yml`).
- Never add `CLAUDE.md` or duplicate rule files; edit `AGENTS.md` as the single source of truth.
