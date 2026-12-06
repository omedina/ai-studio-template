# Architecture Decision Records (`docs/adr/`)

Draft a new ADR **before** implementing whenever a change introduces or alters:
- database schemas, auth/RLS models, or write/privacy boundaries;
- cross-package architecture or external protocols;
- deployment or release invariants.

Never edit an accepted ADR in place — write a new ADR that supersedes it.

| ADR | Status | Summary |
| --- | --- | --- |
| [0001](0001-release-and-governance-foundation.md) | Accepted | Decoupled `main` → `production` release pipeline and multi-agent operating model |
