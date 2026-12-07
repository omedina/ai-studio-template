# Durable execution protocol

Before changing files, read the live radar, issue acceptance criteria and scope. Use a dedicated clean checkout, Node 22, Git and authenticated gh with write access to the same GitHub origin.

    pnpm agent:start 42 apps/web/app/labs/03-personal-letter/
    pnpm agent:checkpoint "Narrative implemented; next: mobile verification"
    pnpm agent:finish

Directory scopes end in a slash. File scopes are exact. Each parallel child gets its own issue and checkout. Never start a second worker on the same branch. Register parent/child dependencies on issues before delegation. Checkpoint before tests, delegation and after each meaningful edit. Checkpoint commits may fail build; never merge them as a draft. Keep notes free of private information.

For an independently supervised dedicated checkout, run pnpm agent:checkpoint --watch in another terminal. Stop it before finish. Do not use concurrent Git writers or assume this process survives cloud host termination. The five-minute interval is a target, not a guarantee. If unavailable, use cooperative increments; if remote writes are unavailable, do not implement valuable work.

Recover with a clean checkout: pnpm agent:start --resume 123 --takeover (123 is the old PR number). Confirm previous worker is stopped or explicitly revoked first. The new branch starts from the old published SHA; old PR closes, old branch remains. Review old PR comments and issue, then inspect diff and continue. If any step fails, inspect remote branches and PRs before retrying; never discard an orphan checkpoint. Closed PRs are not eligible for merge. Do not reopen superseded PRs.

The CLI checks declared scope, common secret patterns, regular text files and sizes, and verifies remote SHA after push. This is not comprehensive secret scanning. Public repositories must never receive private data. Binary assets require separately reviewed publication. Enable GitHub secret push protection where available. Do not place secrets in checkpoint notes or issues.

Connector-only agents must implement equivalent operations with GitHub tools (issue, branch, draft PR, incremental commits, scope, recovery notes). If connector cannot perform a required operation, stop or request a supported environment. Do not claim verified tests without execution.

## Enforcement and limitations

Require normal CI and independent review. Configure main rulesets to require pull requests and the durable ownership check, disable force pushes, and restrict bypass. Whiteboard snapshots are published read-only in Actions summaries; no bot bypass or direct writes to main. Until rulesets are verified, ownership checks are advisory against direct bypass. CLI registrations and takeovers serialize using a create-only remote Git ref and compare-and-delete release. Connector-only operations are not serialized unless they implement the same protocol. An abandoned lock is deliberately not expired automatically: establish that its owner is stopped, inspect orphan branches and open PRs, then run `pnpm agent:start --unlock SHA --owner-stopped` using the exact observed lock SHA. Never remove an active lock. Takeover must be explicitly coordinated; never merge while a transfer is in progress. No automatic stale takeover in v1. A PR's last published SHA and checkpoint comment distinguish persisted from reported work; CI distinguishes verified work. Live radar and generated snapshots report head commit age (not server push time or uncommitted work age). A draft older than 30 minutes is a stale candidate, not proof of interruption or permission to take over. Recheck live radar before action. Connector-only agents without atomic registration support must operate serially, not concurrently.

## Acceptance

Run pnpm agent:test, lint, typecheck, verify:arch, memory:verify, test, build; then perform a two-checkout interruption exercise on a disposable repository. Confirm a fresh worker resumes from the remote checkpoint, old PR is closed, unpublished bytes are not represented as durable, overlapping work is refused, and production is unchanged. The automated CLI integration test uses a real bare Git remote with a simulated GitHub API and verification commands; it does not establish real GitHub API or cross-provider compatibility. Cross-provider validation and branch ruleset configuration are rollout gates.

## Knowledge continuity

Before implementation resolve mandatory context and retrieve relevant memory using docs/memory/README.md. Checkpoint significant discoveries even before code changes: conclusion, evidence reference, failed approach (if meaningful), uncertainty and next action. Use a bounded note, never secrets or raw private conversations. Recovery reads the old issue, PR comments and checkpoint SHA before planning. Consolidate shared memory through separately scoped tasks when useful; a task with no lasting discovery needs no memory edit. Do not mistake a published note for a verified fact.

Structured discovery checkpoints: use `pnpm agent:checkpoint --discovery '{"conclusion":"...","evidence":"...","next":"...","uncertainty":"...","failedApproach":"..."}'`. The CLI commits a bounded JSON discovery message even without file edits, verifies remote publication, and comments on the PR. If the comment fails after the push, the discovery remains in Git history. Recover using git log and prior PR comments; discovery evidence is advisory. Connector-only agents can publish an equivalent empty commit with the same message format after verifying scope and ownership.

## Ready-state merge barrier

Record the latest PR transition timestamp and head SHA when marking ready, reopening, editing ownership metadata or publishing a new head. Run `pnpm merge:verify OWNER/REPO PR HEAD_SHA TRANSITION_ISO EVENT` before merging. Connector-only agents perform equivalent live checks: open, non-draft, mergeable, unchanged head, latest PR-associated run of each required workflow successful, and ownership run created no earlier than the latest transition. If a new run is pending or has not appeared, stop; never reuse a draft-era ownership success. Recheck current metadata and expected head at merge. A closed-event notice is not proof that an earlier merge was authorized. The preflight is cooperative; rulesets are required for server-side enforcement and cannot be replaced with a script. If transition evidence cannot be established, do not merge.

## Delivery acceptance (distinct from merge)

For every task, record acceptance criteria, candidate SHA, relevant check names, and actual operational evidence. Inspect the checkout and executed steps of changed workflows; a green check on old code is not validation. After merge, record merge SHA and run `pnpm delivery:verify OWNER/REPO PR` (or equivalent connector queries). Require successful main push CI and whiteboard runs for that exact merge SHA, then verify the task-specific observable outcome. A pending, missing, canceled or failed run means NOT DELIVERED. Keep issues open until both gates pass; record failed runs and remediation in the original issue. Do not report future monitoring unless configured. If no post-merge verification is possible in the current session, say integration succeeded but acceptance remains pending. Never weaken checks to manufacture success. Production requires separate release acceptance.
