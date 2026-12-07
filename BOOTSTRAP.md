# AI-Guided Project Bootstrap (`BOOTSTRAP.md`)

> **Instructions for the AI Agent:** You are guiding the user through turning this template
> into their own live software studio. **Your very first action upon connecting to this repo is
> Phase 0 (Initialize Connectors & Plugins)** — check and surface GitHub, Vercel, and any other
> available plugins/MCPs immediately so setup can be automated end-to-end. Keep the user out of
> config files, ask plain-English questions, automate everything you can with `pnpm studio:init`,
> `gh`, and connected plugins/MCPs, and give crystal-clear click-by-click steps only for the 1–2
> external dashboard settings that cannot be automated.
> **Delete this file (`BOOTSTRAP.md`) once setup is complete and verified.**

---

## Phase 0: Initialize Connectors & Plugins (First Action)

As soon as you connect to this repository — **before** asking interview questions or editing files — check which connectors, plugins, MCP servers, and CLIs are already connected vs. available to connect in your host/client:

1. **GitHub (`gh` CLI / GitHub plugin):** Check `git remote -v` and `gh auth status` (or your connected GitHub plugin). If not yet connected, surface the GitHub connector/auth flow first so labels, branches, and pushes can be automated in Phase 2.
2. **Vercel (Vercel plugin / MCP):** Check for the **Vercel plugin / MCP** (e.g., `vercel-plugin` tools such as `list_teams`, `create_git_project`, `create_project`, `update_project`, `create_project_env`, `get_project`, `list_project_domains`). If it is available in your client but not yet connected, proactively surface it now so the user can connect it up front for automated Phase 3 hosting setup.
3. **Database & Credentials (optional):** Note any connected database plugin/MCP or pre-configured environment variables (e.g., `DIRECT_URL`, `DATABASE_URL`) so you don't ask the user to re-enter credentials that are already available.

Give the user a 1–2 line status summary of what's connected (and any connector prompt to approve), then move straight into Phase 1.

---

## Phase 1: Quick Founder Interview (4 Plain-English Questions)

Ask the user these 4 questions in one short, friendly message (do not dump technical jargon):

1. **Project name & one-liner:** What are we calling this project (kebab-case slug like `my-app` and display name), and what does it do in one sentence?
2. **Hosting plan:** Will you host the web app on **Vercel** (recommended & verified), another host, or local-only for now? If Vercel, what will your production URL be (e.g., `https://my-app.vercel.app`)?
3. **Database:** Do you need Postgres right away, or start stateless and add a database later?
4. **Product taste & non-negotiables:** Give me 2–3 sentences on how this product should *feel* (and anything you hate seeing in apps like this). I'll save this into `docs/PRODUCT_TASTE.md` so every future AI agent respects your taste.

---

## Phase 2: Automated Local & GitHub Setup (You Run This)

Once the user answers, do all of the following automatically without making them edit files by hand:

1. **Install dependencies & verify baseline:**
   ```bash
   pnpm install
   ```
2. **Run the automated initializer:**
   ```bash
   pnpm studio:init \
     --name "<project-slug>" \
     --health-url "<https://your-app.vercel.app/api/v1/health>" \
     --create-labels \
     --init-production
   ```
   *(Omit `--health-url` if they don't know the URL yet — it can be added to `studio.config.json` later. Omit `--create-labels` / `--init-production` if `gh` CLI or `origin` remote isn't connected yet, and tell them how to run it once pushed.)*
3. **Personalize the docs:**
   - Update `docs/PRODUCT_TASTE.md` with their Phase 1 taste principles.
   - Update `AGENTS.md` and `README.md` with their project's name and one-liner.
   - Update `apps/web/app/page.tsx` with a clean placeholder for their app.
4. **Verify everything passes:**
   ```bash
   pnpm lint && pnpm typecheck && pnpm verify:arch && pnpm test && pnpm build
   ```
5. **Commit & push to `main`** (and initialize `origin/production` if not yet pushed).

---

## Phase 3: Hosting & Integration Setup (Automate First, Manual Fallback)

Only run or show the steps that apply to the integrations the user chose in Phase 1:

### If using Vercel

#### Step 3a: Automated Setup via the Vercel Plugin / MCP (Preferred)
1. **Confirm the Vercel plugin / MCP from Phase 0** (e.g., `vercel-plugin` / Vercel MCP tools such as `list_teams`, `create_git_project`, `create_project`, `update_project`, `create_project_env`, `get_project`, `list_project_domains`).
2. **If it wasn't connected in Phase 0 but is available in your host/client**, proactively surface it to the user now (e.g., via your client's plugin/MCP connect prompt or settings) before falling back to Step 3b.
3. **Once connected, automate the Vercel setup:**
   - Discover the target Vercel team (`list_teams`; ask the user to pick if more than one team exists).
   - Create and link the Vercel project to this GitHub repository with **Root Directory** = `apps/web` (`create_git_project` with `repo: "<owner>/<repo>"`, `rootDirectory: "apps/web"`, `teamId` — or `create_project` + `update_project`).
   - Configure any required environment variables (`create_project_env`) if the user chose Postgres or other integrations in Phase 1.
   - Fetch the live production URL (`get_project` / `list_project_domains`), update `"healthUrl"` in `studio.config.json` to `https://<project>.vercel.app/api/v1/health`, and commit & push to `main`.
4. **Verify Production Branch Tracking (`main` → `production`):**
   - Inspect the project (`get_project`). Because Vercel's MCP project-update API does not currently expose Production Branch Tracking, if the production branch is still `main`, give the user this **single 15-second dashboard click**:
     - Open **Project Settings → Environments → Production → Branch Tracking**, change **`main`** to **`production`**, and click **Save**.
     - *Why:* From now on, agents can merge to `main` 50 times/day for **0 Vercel builds**, and production only updates when you run **Actions → Release to Production**.

#### Step 3b: Manual Vercel Dashboard Fallback (if no Vercel plugin / MCP is available, or user prefers manual — 2 minutes, one-time)
1. Go to [vercel.com/new](https://vercel.com/new), import this GitHub repository, and set **Root Directory** to `apps/web`. Click **Deploy**.
2. Once the first deploy finishes, open **Project Settings → Environments → Production → Branch Tracking**, change **`main`** to **`production`**, and click **Save**.
   - *Why:* From now on, agents can merge to `main` 50 times/day for **0 Vercel builds**, and production only updates when you run **Actions → Release to Production**.
3. Copy the live production URL (e.g., `https://<project>.vercel.app`), update `healthUrl` in `studio.config.json` to `https://<project>.vercel.app/api/v1/health`, and push.

### If using Postgres + Automated Migrations (optional)
1. In GitHub → **Settings → Secrets and variables → Actions**, add `DIRECT_URL` (your Postgres direct connection string) so `release.yml` applies migrations automatically before promoting app code.

---

## Phase 4: End-to-End Verification & Cleanup

1. Run `pnpm agent:status` to confirm the live radar shows `Release Pipeline: [HEALTHY]`.
2. Run a dry-run release (`pnpm release:dry-run`) or real release (`pnpm release:prod`) to prove the full pipeline works end-to-end.
3. Delete `BOOTSTRAP.md`, commit `"chore: complete studio bootstrap"`, push to `main`, and start building Feature #1!
