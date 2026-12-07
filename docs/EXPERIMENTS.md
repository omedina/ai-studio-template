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

### 6. Vercel Serverless Functions enforce a hard 4.5 MB request body cap (HTTP 413)
- **Failure mode:** Uploading multiple images or PDFs in a single JSON POST request fails in production with HTTP 413 even when it works on `localhost`.
- **Permanent ratchet:** Compress images client-side and extract/upload one file per request before sending structured payloads to chat/API routes (documented in `apps/web/AGENTS.md`).

### 7. iOS Safari flex-column card collapse (`overflow: hidden` + `flex-shrink: 1`)
- **Failure mode:** Cards inside a scrollable `display: flex; flex-direction: column` container can collapse vertically to 0px on iOS Safari when `overflow: hidden` is combined with default `flex-shrink: 1`.
- **Permanent ratchet:** Always set `flex: 0 0 auto` on non-shrinking cards inside scrollable flex columns (documented in `apps/web/AGENTS.md`).

### 8. Unknown coordination must never be rendered as idle
- Failure mode: failed GitHub CLI queries were converted to empty strings and shown as no locks.
- Ratchet: explicit UNKNOWN output, nonzero live radar exit and regression test in generate-state.test.ts.

### 9. Match the workspace test runner and initialize package manager before cache discovery
- Verified in PR #3, CI runs 47739919975 and 47739920001: Vitest discovered a node:test file but reported no suite; setup-node attempted pnpm cache discovery before pnpm was installed.
- Ratchet: use Vitest for workspace tests and disable setup-node package-manager cache in the standalone policy job before installing pnpm.

### 10. Durable execution acceptance evidence
- CI at a042f05: lifecycle tests pass against real Git and a simulated GitHub API. Git URL rewriting in the fixture revealed that remote get-url expands insteadOf rules; read configured origin for identity instead.
- Live connector fixture #4, PRs #5 and #6: empty registration commit accepted; remote checkpoint 15279c33cb91465821fc53dfe547dc49a1c26387 recovered with identical blob SHA. Both fixture PRs and the issue closed without merging. This is not independent model or live shell CLI validation.
- Repository rulesets query returned none and both main and production were unprotected. Required checks cannot be claimed enforced. Admin setup remains a rollout gate; do not silently bypass it or break release/whiteboard bot writes.

### 11. Template identity is a hard project boundary
- Blind product trial PR #7 targeted the canonical template, changed 11 files including app and product taste, and used an unregistered Cursor branch. The source instructions did not explicitly distinguish provisioning from implementation, and legacy PR policy passed unregistered branches.
- Ratchet: verify actual repository identity before writes; stop if separate provisioning is unavailable. Initializer refuses the canonical source origin. Source-template product-path PRs require registered ownership and explicit template maintenance intent (`<!-- studio-template-maintenance -->`), only when founder specifically requests template maintenance. The marker is an intent declaration, not authentication; rulesets and independent review remain necessary. Never treat a passing advisory check as branch protection.

### 12. Ready-for-review invalidates prior ownership verification
- PR #11 was marked ready and merged before its fresh ownership run 47790722692 evaluated live state. The open-state assertion failed after merge; main CI 47790732677 and all 9 execution tests passed. The failure is a sequencing defect, not evidence of a broken build.
- Ratchet proposed in PR #13: require fresh ready-state ownership verification and latest successful runs, use expected head SHA, explicitly identify stale closed events, and regress pending/old/wrong-PR checks. Server-side enforcement remains outstanding. Do not treat a closed-event notice as authorization.

### 13. Protected main requires read-only operational telemetry
- On December 7, 2026, ruleset 28923297 became active with required PRs and no bypass. Prior whiteboard workflow contained a direct git push to main. The incompatibility follows from the configured policy; a rejected push has not yet been independently observed here.
- Proposed ratchet (PR #15): static STATE.md entry point, live CLI/connector coordination, read-only Actions job summaries. Avoid recurring telemetry PRs and broad bypass.

### 14. Green checks must execute candidate code; merge is not delivery
- PR #15 passed its whiteboard check while checkout was hard-coded to main. Post-merge runs 47793383917 and 47793412206 failed with coordination unknown and suppressed underlying errors. Main CI 47793383866 passed. Issue #14 was closed prematurely and reopened.
- Proposed correction in PR #17: explicit candidate checkout with SHA assertion, shared paginated REST collector with operation-level sanitized errors, explicit tests for collection failure and exact merged-push delivery acceptance. REST is a design choice; the original failing GraphQL query could not be isolated from suppressed logs. Do not claim the new collector works until live workflow evidence passes.
