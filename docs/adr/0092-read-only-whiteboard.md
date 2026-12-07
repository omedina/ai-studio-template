# 0092 — Read-only coordination snapshots

Status: Proposed

Active main ruleset 28923297 requires PRs and has no bypass actors. Direct whiteboard commits are incompatible with that policy. Live GitHub PRs, issues and refs remain the authoritative coordination sources; STATE.md becomes static navigation, and the workflow publishes timestamped job summaries with read-only repository permissions. No extra PRs, privileged app or external service. Unknown coordination fails closed. Snapshot freshness is not ownership. Existing historical state commits remain in Git history. This supersedes direct whiteboard writes only; production promotion stays unchanged.

Rollback must preserve protected main: restore a read-only view, never restore direct bot pushes without explicit governance review.
