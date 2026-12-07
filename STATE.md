# Studio coordination entry point

This file is static. Live coordination is not stored in the integration branch.

Before starting, resuming or merging work:
- Shell agents: run `pnpm agent:status` and `pnpm state:sync` for live read-only views.
- Connector agents: query open PRs (including declared task scopes, changed paths and head SHAs), claimed issues, and current main/production refs directly.
- Humans: open the latest [whiteboard workflow summary](../../actions/workflows/sync-state.yml). It is a timestamped snapshot, not a lock or live authority.

If current ownership or scope cannot be verified, stop new implementation. Never infer idle from a stale snapshot or missing data.

See [durable execution](docs/DURABLE_EXECUTION.md) and [AGENTS](AGENTS.md).
