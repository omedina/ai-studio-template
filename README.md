# AI Studio Template (`ai-studio-template`)

A battle-tested **AI-Native Software Studio Foundation** built for solo founders and small teams shipping at AI speed with multiple coding agents (Antigravity, Claude Code, Codex, Cursor, Gemini CLI).

## Start in 60 Seconds — Just Point Your AI Here

1. Click **"Use this template" → "Create a new repository"** on GitHub (or clone this repo).
2. Open your new repo in your AI coding agent and send this one message:

> **"Read `BOOTSTRAP.md` and guide me through setting up this project."**

Your AI will interview you in plain English, run the automated initializer (`pnpm studio:init`), create your GitHub workflow labels and `production` release branch, and walk you through the 1–2 remaining dashboard clicks (like connecting Vercel).

---

## Why This Foundation Exists

Traditional repo templates assume human velocity (2–5 merges/day). When multiple AI agents merge 20–50 PRs/day, three things break immediately:
1. **Agents collide** on the same files because they have no shared live awareness.
2. **Every merge triggers a production deploy**, burning free/hobby hosting quotas (e.g., Vercel Hobby's 100 deploys/24h cap) and shipping half-batched work.
3. **Institutional memory disappears** between chats — agents repeat dead ends and violate your product taste.

This template solves all three out of the box:

| Layer | What’s Included |
| --- | --- |
| **Vendor-Neutral AI Entry** | [`AGENTS.md`](AGENTS.md) (read natively by Claude Code, Codex, Cursor, Antigravity) + [`GEMINI.md`](GEMINI.md) pointer for Gemini CLI. |
| **Live Multi-Agent Radar** | [`STATE.md`](STATE.md) auto-maintained by GitHub Actions + `pnpm agent:status` Step 0 radar showing open PR file locks, claimed issues, and release queue. |
| **Decoupled `main` → `production` Releases** | Agents merge freely to `main` (**0 Vercel deploys**). Click **Actions → Release to Production** (`.github/workflows/release.yml`) to run the full Release Gate, apply DB migrations, fast-forward `production`, cut a GitHub Release with auto-notes, and verify live `/api/v1/health` SHA. |
| **Bounded RSI Ratchet** | [`docs/EXPERIMENTS.md`](docs/EXPERIMENTS.md) (append-only institutional memory), [`docs/PRODUCT_TASTE.md`](docs/PRODUCT_TASTE.md), [`docs/AGENT_PLAYBOOK.md`](docs/AGENT_PLAYBOOK.md), and [`docs/adr/`](docs/adr/). |
| **Clean Full-Stack Starter** | Turborepo + pnpm 10 + Node 22 + Next.js 16 App Router (`apps/web`) + `/api/v1/health` build-SHA endpoint + pure TypeScript domain package (`packages/core`) + Vitest + ESLint + strict TypeScript. |

---

## Required vs. Optional Integrations (Verified Matrix)

Everything below has been **live-verified in production** (see [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md) for exact setup steps and known gotchas):

| Integration | Status | Cost | What It Powers |
| --- | --- | --- | --- |
| **GitHub + GitHub Actions** | **Required** | Free | CI (`ci.yml`), `STATE.md` whiteboard (`sync-state.yml`), 1-click `main` → `production` releases (`release.yml`), and GitHub Issues coordination. Uses built-in `GITHUB_TOKEN` — **zero secrets required**. |
| **Vercel (Hobby or Pro)** | **Recommended (Verified)** | Free / Pro | Hosts `apps/web` exclusively from the `production` branch (`apps/web/vercel.json`). Merges to `main` burn **0** Vercel builds. |
| **Postgres + Drizzle (`DIRECT_URL`)** | **Optional (Verified)** | Free / Paid | Automated pre-release DB migrations in `release.yml` & `db-migrate.yml` before app code promotes. |
| **Multi-AI Coding Tools** | **Verified** | Varies | Verified with **Antigravity**, **Claude Code**, **Gemini CLI**, **Cursor**, and **OpenAI Codex** reading `AGENTS.md` + `STATE.md`. |

---

## Core Commands

```bash
pnpm install          # Install workspace dependencies (Node 22+, pnpm 10+)
pnpm dev              # Start Next.js dev server (apps/web)
pnpm agent:status     # Step 0 multi-agent radar (locks, issues, release queue, live prod SHA)
pnpm lint             # ESLint across all packages
pnpm typecheck        # Strict TypeScript across all packages
pnpm verify:arch      # Architectural guardrail check
pnpm test             # Vitest across all packages
pnpm build            # Production Next.js + Turborepo build
pnpm release:dry-run  # Preview commits queued in production..main
pnpm release:prod     # Trigger Release to Production workflow
```

## License

MIT — fork it, customize it, ship faster.
