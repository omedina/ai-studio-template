# Web App Surface (`apps/web`)

> Scoped rules loaded when editing Next.js routes, API handlers, or UI components.
> Root laws in [`/AGENTS.md`](../../AGENTS.md) and [`/docs/PRODUCT_TASTE.md`](../../docs/PRODUCT_TASTE.md) always apply.

## Boundaries & Security
- **Keep domain logic in `packages/core`:** Route handlers and React components should stay thin and delegate business logic to `@studio/core` (or your renamed scope).
- **Fail-closed admin APIs:** Any `/api/v1/admin/*` route must require verified authentication and never leak PII in diagnostic payloads.
- **Zero single-user hardcoding:** Never hardcode one demo user's identity, city, or credentials into shared UI components.

## Mobile & Platform Invariants
- **Vercel 4.5 MB body limit:** Never send raw multi-file payloads in one serverless JSON request — compress images client-side or upload per-file.
- **iOS Safari flex columns:** Always set `flex: 0 0 auto` on non-shrinking cards inside scrollable flex columns so cards never collapse to 0px height.
- **CSS transform keyframes:** Never animate `to { transform: none }` on elements positioned with `transform: translate(-50%, -50%)`.

## Verification
```bash
pnpm --filter @studio/web lint
pnpm --filter @studio/web typecheck
pnpm --filter @studio/web test
pnpm --filter @studio/web build
```
