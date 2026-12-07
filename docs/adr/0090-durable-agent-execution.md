# ADR 0090: Durable agent execution

Status: Proposed (issue #2)

Agents are disposable; published work is durable. GitHub issues carry acceptance criteria, draft PRs carry scope and handoff, and isolated remote branches carry code. No new service or database. A task branch is published before editing. Checkpoints may fail build but must pass scope and secret checks. Recovery starts from a published SHA, on a new ownership generation; old branches are retained and old PRs closed before takeover. Integration requires live ownership and normal CI. A failed coordination query is unknown, never empty.

Public repositories require particular care: do not checkpoint secrets, private material, or unreviewed binary artifacts. Local scanning is defense in depth, not a guarantee. Automatic snapshots are opt-in on environments with a dedicated worktree and independent process; unsupported environments must use bounded cooperative checkpoints. No remote mechanism can recover never-uploaded bytes.

Initial implementation targets cooperative CLI and tests; automatic execution is enabled only after environment validation. GitHub rulesets and merge gates must be configured and verified before claiming enforcement against bypass. Scheduled watchdogs are advisory, not precise failure detectors. No changes to release cadence.
