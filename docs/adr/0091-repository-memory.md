# 0091 — Repository-native institutional memory

Status: Proposed (founder authorized implementation; review before adoption).

One generated repository serves one product. System and product memory evolve locally; no upstream connection, database or runtime-specific memory required. GitHub tasks/checkpoints retain execution memory. Canonical decisions and primary evidence remain authoritative; compiled knowledge is advisory, revisable, and never grants permissions.

Use small Markdown records with a single JSON metadata line, deterministic generated indexes, bounded retrieval and explicit provenance. Mandatory context is resolved separately from ranking. Missing mandatory records stop consequential product work; missing optional knowledge is reported. Observations with changed applicability or expired verification must be revalidated. Disputed/superseded records are not recommended as current knowledge. No automatic cross-repository publication.

Record valuable discoveries in task checkpoints before consolidation. Consolidation is separately scoped and reviewed; resolve conflicts against current evidence. Preserve original evidence. Never store secrets or raw private conversations; use minimal approved product intent, and do not write private product material to public repositories.

Evaluate using pinned baseline 63993ce77aa87ec8a85c1a4f88fc6a6f69a8c17b and matched fresh sessions; compare control, ideal retrieval, autonomous retrieval and adversarial memory. No claim of behavioral improvement until measured. Rollback: revert memory feature commits without altering source evidence or product records; export any new records before reverting.

V1 is intentionally local and deterministic. No vector store, automatic LLM consolidation, shared registry, or new runtime. CI validates structural integrity, not semantic truth or agent compliance. Required branch protections remain an administrative rollout gate.
