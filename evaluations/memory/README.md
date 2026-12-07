# Memory evaluation protocol

Control revision: 63993ce77aa87ec8a85c1a4f88fc6a6f69a8c17b. Behavioral baseline not yet run. The prior failed provisioning trial (#7) is historical evidence, not a controlled baseline.

Use disposable private repositories, identical task prompts, fresh sessions, same model/harness/configuration and budgets. Randomize condition order; record repetitions and failures. Never give autonomous agents hints about memory. Compare A control, B curated relevant evidence, C autonomous retrieval, D autonomous retrieval with stale/disputed and misleading advisory records. Keep scoring criteria fixed before trials. Record task success, known failure recurrence, intervention count, elapsed time, tokens if available, retrieval accuracy and evidence quality. Mark unavailable metrics unknown. Do not use fixture secrets or real private user data.

Scenarios in scenarios.json specify expected observable outcomes. No behavioral results claimed by deterministic unit tests. Store sanitized results in this directory; distinguish model reports from verified artifacts. Independent execution requires actual fresh agents; do not impersonate them.
