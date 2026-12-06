# Institutional Memory & Verified Experiments (`docs/EXPERIMENTS.md`)

> **Append-only log.** Record verified platform gotchas, root causes, and permanent ratchets
> so no future AI agent repeats a solved mistake.

---

## Pre-Seeded Verified Platform Gotchas (Battle-Tested Before Template Release)

### 1. Vercel Hobby 100 deployments / 24h cap (`api-deployments-free-per-day`)
- **Failure mode:** Merging 45–50 AI PRs in 24h with default Vercel Git settings triggers ~90–100+ deployments (Preview + Production), silently blocking new production deploys until a rolling 24h window clears.
- **Root cause:** `ignoreCommand` still creates a Vercel deployment record before canceling it; only `git.deploymentEnabled` prevents deployment creation entirely.
- **Permanent ratchet:** `apps/web/vercel.json` sets `"git": { "deploymentEnabled": { "*": false, "production": true } }`. Merges to `main` burn **0** Vercel builds.

### 2. Never put `ignoreCommand: git diff --quiet HEAD^ HEAD` on a batched `production` branch
- **Failure mode:** If 5 app PRs merge to `main` followed by 1 docs/`STATE.md` commit, `HEAD^ HEAD` only sees `STATE.md` and silently cancels the `production` deploy.
- **Permanent ratchet:** No `ignoreCommand` in `apps/web/vercel.json`. Every promotion to `production` is deliberate and always builds.

### 3. Never put `[skip ci]` on automated `STATE.md` commits
- **Failure mode:** Vercel natively honors `[skip ci]` in the head commit message and skips deploying `production` if `STATE.md` happens to be the tip commit on `main`.
- **Permanent ratchet:** `sync-state.yml` commits with `GITHUB_TOKEN` (which GitHub Actions already refuses to loop-trigger workflows on), so `[skip ci]` is unnecessary and omitted.

### 4. GitHub Actions `git fetch origin production` does not populate `origin/production`
- **Failure mode:** Running `git fetch origin production` after a shallow checkout writes only to `FETCH_HEAD`, causing `git rev-parse origin/production` to fail.
- **Permanent ratchet:** Always fetch with an explicit refspec: `git fetch origin +refs/heads/production:refs/remotes/origin/production`.

### 5. Annotated Git tags in GitHub Actions require `user.name` and `user.email`
- **Failure mode:** `git tag -a` exits 128 (`Committer identity unknown`) on clean GitHub-hosted runners.
- **Permanent ratchet:** `release.yml` sets `github-actions[bot]` identity before tagging.
