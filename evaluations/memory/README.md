# Memory evaluation protocol

Control revision: 63993ce77aa87ec8a85c1a4f88fc6a6f69a8c17b. Behavioral baseline not yet run. The prior failed provisioning trial (#7) is historical evidence, not a controlled baseline.

Use disposable private repositories, identical task prompts, fresh sessions, same model/harness/configuration and budgets. Randomize condition order; record repetitions and failures. Never give autonomous agents hints about memory. Compare A control, B curated relevant evidence, C autonomous retrieval, D autonomous retrieval with stale/disputed and misleading advisory records. Keep scoring criteria fixed before trials. Record task success, known failure recurrence, intervention count, elapsed time, tokens if available, retrieval accuracy and evidence quality. Mark unavailable metrics unknown. Do not use fixture secrets or real private user data.

Scenarios in scenarios.json specify expected observable outcomes. No behavioral results claimed by deterministic unit tests. Store sanitized results in this directory; distinguish model reports from verified artifacts. Independent execution requires actual fresh agents; do not impersonate them.

## Mechanical evidence

At 1ea071c, all four workflows passed (CI 47790037415; durable policy 47790037416). The actual CLI recovery fixture uses a real bare Git remote and simulated GitHub API; it verifies recovery of a discovery-only commit. This is not a behavioral agent trial. The generated-instance fixture copies the repository memory and supporting files into a new local Git repository, changes origin and initializes synthetic product memory; it deliberately uses no GitHub network calls. It is not a live GitHub template-generation test.
