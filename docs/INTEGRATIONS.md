# Verified Integrations Matrix (`docs/INTEGRATIONS.md`)

This template only documents integrations that have been **live-verified in production**.

---

## 1. GitHub + GitHub Actions — **Required (Free Tier)**

- **Auth:** Uses GitHub's built-in `GITHUB_TOKEN` — **zero custom secrets required**.
- **What it powers:**
  - `.github/workflows/ci.yml` — Lint, TypeScript, architecture guardrails, Vitest, and Next.js build on every PR and push to `main`.
  - `.github/workflows/sync-state.yml` — Automatically refreshes [`STATE.md`](../STATE.md) whenever `main`, `production`, or GitHub Issues change.
  - `.github/workflows/release.yml` — 1-click **Release to Production** (`main` → `production`) with full Release Gate, GitHub Release notes, and live `/api/v1/health` verification.
- **Automated setup:** Run `pnpm studio:init --create-labels --init-production` (requires `gh` CLI authenticated to your GitHub account).

---

## 2. Vercel (Hobby or Pro) — **Recommended & Live-Verified**

- **Why this setup matters:** Vercel Hobby enforces a hard **100 deployments per 24 hours** cap (`api-deployments-free-per-day`). Under default Vercel settings, 50 AI-merged PRs = 100 deploys (50 Preview + 50 Production) = silent production lockouts.
- **How this template solves it:**
  - `apps/web/vercel.json` sets `"git": { "deploymentEnabled": { "*": false, "production": true } }`.
  - Merges to `main` and feature branches create **0** Vercel deployments.
  - Only **Release to Production** (fast-forwarding `production`) creates **1** atomic production deployment.
- **Preferred — Automated setup via Vercel Plugin / MCP:**
  - When an AI agent connects to the repo, its first action (`BOOTSTRAP.md` Phase 0) is to check for and surface available connectors (GitHub and the **Vercel plugin / MCP**). In Phase 3, it uses the connected Vercel plugin/MCP to automate setup before falling back to manual dashboard steps.
  - Once connected, the agent automates:
    1. Discovering the target Vercel team (`list_teams`).
    2. Creating and linking the project to the GitHub repo with **Root Directory** = `apps/web` (`create_git_project` or `create_project` + `update_project`).
    3. Configuring environment variables if needed (`create_project_env`).
    4. Reading the live production domain (`get_project` / `list_project_domains`) and updating `studio.config.json` (`"healthUrl": "https://<your-domain>/api/v1/health"`).
  - **Remaining 1-click dashboard step (15 seconds):** Vercel's MCP project-update API does not currently expose Production Branch Tracking. Verify the production branch with `get_project`; if it is still `main`, open **Project Settings → Environments → Production → Branch Tracking**, change `main` to `production`, and click **Save**.
    *(Note: Vercel moved Production Branch from the `Git` tab to `Environments → Production → Branch Tracking`.)*
- **Fallback — One-time Vercel Dashboard setup (2 minutes, no plugin/MCP):**
  1. Import your repo at [vercel.com/new](https://vercel.com/new) with **Root Directory** = `apps/web`.
  2. Go to **Project Settings → Environments → Production → Branch Tracking**.
     *(Note: Vercel moved Production Branch from the `Git` tab to `Environments → Production → Branch Tracking`.)*
  3. Change the tracked branch from `main` to `production` and click **Save**.
  4. Put `https://<your-domain>/api/v1/health` into `studio.config.json` (`"healthUrl"`).

---

## 3. Postgres + Drizzle Migrations — **Optional & Live-Verified**

- **When to enable:** As soon as you add a database (`packages/db` with `db:migrate` script).
- **One-time GitHub Secret:** Add `DIRECT_URL` (preferred for migrations) or `DATABASE_URL` in **GitHub → Settings → Secrets and variables → Actions**.
- **Verified behavior:**
  - `.github/workflows/release.yml` runs `pnpm db:migrate` **before** fast-forwarding `production`, so your database schema is always ahead of the new app code.
  - `.github/workflows/db-migrate.yml` also supports manual `workflow_dispatch` and triggers on `production` pushes touching `packages/db/migrations/**`.

---

## 4. Multi-AI Coding Agent Compatibility — **Live-Verified**

| AI Tool | Entry File Read Automatically | Notes |
| --- | --- | --- |
| **Antigravity** | `AGENTS.md` | Full shell + `gh` + `pnpm agent:status` support |
| **Claude Code** | `AGENTS.md` | Reads `AGENTS.md` natively when `CLAUDE.md` is absent |
| **Gemini CLI** | `GEMINI.md` → `@./AGENTS.md` | Single-line pointer avoids rule duplication |
| **Cursor** | `AGENTS.md` | Reads `AGENTS.md` + `STATE.md` |
| **OpenAI Codex** | `AGENTS.md` | Reads `AGENTS.md` + `STATE.md` |
