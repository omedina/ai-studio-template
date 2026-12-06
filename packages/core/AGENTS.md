# Pure Domain Core (`packages/core`)

> Scoped rules loaded when editing domain logic, schemas, or business rules.
> Root laws in [`/AGENTS.md`](../../AGENTS.md) always apply.

## Invariants
- **Framework-agnostic:** Never import `next`, `react`, or `react-dom` here (enforced live by `studio-boundaries/enforce-dag` in ESLint and `pnpm verify:arch`).
- **Pure & unit-tested:** Every new module in `src/` should have a deterministic Vitest unit test (`*.test.ts`) that runs with zero network calls.
- **Dependency direction:** `apps/web` may import `packages/core`, never the reverse.

## Verification
```bash
pnpm --filter @studio/core lint
pnpm --filter @studio/core typecheck
pnpm --filter @studio/core test
```
