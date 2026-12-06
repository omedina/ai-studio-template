# ADR 0001: Decoupled Release Pipeline & Multi-Agent Governance Foundation

- **Status:** Accepted
- **Date:** 2026-12-06

## Context

In AI-native repositories where multiple coding agents merge 20–50 PRs/day, coupling every merge
to `main` with an automatic production deployment exhausts hosting quotas (e.g., Vercel Hobby's
100 deployments/24h cap) and ships half-batched iterations. Parallel agents also collide when
they lack a shared, git-tracked live view of open PR file locks and release state.

## Decision

1. **Decouple integration (`main`) from release (`production`):**
   - `main` is the CI-verified integration trunk (`0` production deploys on merge).
   - `production` is the release pointer, updated exclusively by `.github/workflows/release.yml`
     after passing the full Release Gate, running pending DB migrations, tagging the release,
     and verifying `/api/v1/health`.
2. **Maintain a Git-native live whiteboard (`STATE.md`) and Step 0 radar (`pnpm agent:status`):**
   - Every agent reads `AGENTS.md` + `STATE.md` and runs `pnpm agent:status` before claiming work.
3. **Centralize studio metadata in `studio.config.json`:**
   - Keeps workflows and tooling reusable across any project forked from this template.

## Consequences

- Teams can merge at unlimited AI velocity without hitting Vercel deploy caps.
- Production releases become atomic, auditable batches with automatic GitHub Release notes.
- Users must configure their host's Production Branch to `production` once during setup.
