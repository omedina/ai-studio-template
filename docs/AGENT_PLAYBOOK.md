# Multi-Agent Operating Playbook

> **Audience:** Any AI agent (Antigravity, Claude Code, Cursor, Codex, Gemini CLI, GitHub Actions)
> working in this repository. Read [`AGENTS.md`](../AGENTS.md) and [`STATE.md`](../STATE.md) first.

## 1. Governance Model ("AI-Owned, Founder Governed")

AI agents own day-to-day engineering, testing, observability, and iterative improvement.
The founder owns product taste ([`PRODUCT_TASTE.md`](./PRODUCT_TASTE.md)), architectural
boundaries (`docs/adr/`), and production promotion cadence.

### Risk Tiers

| Tier | Label | Scope | Merge Policy |
| --- | --- | --- | --- |
| **Tier 0** | `risk:tier-0` | Unit tests, lint/type fixes, docs/experiment logs, internal refactors | Auto-merge to `main` on green CI |
| **Tier 1** | `risk:tier-1` | UI/UX polish, new non-breaking features, prompt/pipeline tuning | Auto-merge to `main` on green CI; report shipped batch for founder vibe check |
| **Tier 2** | `risk:tier-2` | Destructive DB/auth/RLS schema changes, weakening eval/test gates, production secrets | Stop and escalate (`needs:founder`) before merging |

---

## 2. The 5 Authority Roles

Operate in one clear role per session to keep incentives clean:

1. **Architect (`architect`)** — Scopes `agent:ready` issues with explicit file boundaries and drafts ADRs.
2. **Creative Director (`director`)** — Owns [`PRODUCT_TASTE.md`](./PRODUCT_TASTE.md), UX rhythm, copy quality, and ruthless cuts of AI slop.
3. **Builder (`builder`)** — Claims one `agent:ready` issue, writes code + tests, opens a draft PR before implementation, checkpoints, passes checks, and marks it ready.
4. **Adversarial Reviewer (`reviewer`)** — Fresh-context review catching bugs, security/auth regressions, scope creep, and taste violations.
5. **Scientist (`scientist`)** — Runs evals/benchmarks, writes Before/After scorecards, and appends verified learnings to [`EXPERIMENTS.md`](./EXPERIMENTS.md).

---

## 3. Parallel Multi-Agent Coordination Protocol

1. Read live radar and [DURABLE_EXECUTION.md](./DURABLE_EXECUTION.md).
2. Create an issue with acceptance criteria and exact scope; use `pnpm agent:start`.
3. Push checkpoints and update recovery notes throughout work; each child task owns its own branch.
4. Use `pnpm agent:finish` to checkpoint and verify before requesting review.
5. Explicitly transfer stale ownership with the recovery command; retain old branches.
6. Never merge a draft, an overlapping task, or work with unknown ownership.
7. Treat merge as integration, not delivery. Follow the post-merge acceptance gate in DURABLE_EXECUTION.md; close issues only after exact merged operational checks and task-specific evidence pass.

---

## 4. Bounded RSI Ratchet (Self-Improvement Loop)

Whenever a bug, platform gotcha, or performance regression is discovered:
1. **Fix the root cause** (not a band-aid).
2. **Add a permanent guardrail** (unit test, `verify-arch` rule, `agent-status` check, or CI gate) so no future agent can hit the same failure twice.
3. **Record the verified fact** in [`EXPERIMENTS.md`](./EXPERIMENTS.md).

---

## 5. Release & Deployment Architecture (`main` → `production`)

Merging and releasing are decoupled so high-velocity AI iteration never spams production deploys or exhausts hosting quotas:

- **`main` (Integration Trunk):** All PRs merge here once CI is green. **0 production deploys** are triggered by merges to `main`.
- **`production` (Release Pointer):** Represents what is live for users. Never push directly to `production` by hand.
- **How to Ship ("Ready for Production"):** Run **Actions → Release to Production** (`.github/workflows/release.yml`, or `pnpm release:prod`). The workflow:
  1. Computes the exact unreleased batch (`origin/production..origin/main`).
  2. Runs the full Release Gate (`lint`, `typecheck`, `verify:arch`, `test`, `build`).
  3. Applies pending DB migrations (`pnpm db:migrate`) *before* promoting app code (if configured).
  4. Fast-forwards `production` to `main`, creates an annotated tag `release/YYYY.MM.DD-<sha>`, and publishes a GitHub Release with auto-generated notes — triggering **1** atomic production deploy.
  5. Polls `/api/v1/health` (if `healthUrl` is set in `studio.config.json`) until live production reports the promoted SHA.
