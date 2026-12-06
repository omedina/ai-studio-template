import { describe, expect, it } from "vitest";
import { auditPrDiff, renderReviewMarkdown } from "../adversarial-review.mjs";

describe("tooling/adversarial-review", () => {
  it("blocks on architecture violations or leaked secrets", () => {
    const res = auditPrDiff({
      changedFiles: ["packages/core/src/foo.ts"],
      addedLinesByFile: {
        "packages/core/src/foo.ts": ['const key = "sk-1234567890abcdefghijklmno";'],
      },
      archViolations: ["packages/core imported next"],
    });

    expect(res.verdict).toBe("BLOCK");
    expect(res.findings.some((f) => f.category === "Architecture")).toBe(true);
    expect(res.findings.some((f) => f.category === "Secret Hygiene")).toBe(true);
  });

  it("warns when core logic changes without a unit test and classifies Tier 2 surfaces", () => {
    const res = auditPrDiff({
      changedFiles: ["packages/core/src/health.ts", ".github/workflows/release.yml"],
    });

    expect(res.verdict).toBe("WARN");
    expect(res.tier).toBe("risk:tier-2");
    expect(res.findings.some((f) => f.category === "Test Coverage")).toBe(true);
    expect(res.findings.some((f) => f.category === "Tier 2 Surface")).toBe(true);
  });

  it("passes cleanly on docs/test-only Tier 0 PRs", () => {
    const res = auditPrDiff({
      changedFiles: ["docs/EXPERIMENTS.md", "packages/core/src/health.test.ts"],
    });

    expect(res.verdict).toBe("PASS");
    expect(res.tier).toBe("risk:tier-0");
    const md = renderReviewMarkdown(res, ["docs/EXPERIMENTS.md"]);
    expect(md).toContain("<!-- ai-studio:adversarial-review -->");
    expect(md).toContain("**PASS**");
  });
});
