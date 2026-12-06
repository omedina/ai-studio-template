import { describe, expect, it } from "vitest";
import { renderStudioDigest } from "../studio-digest.mjs";

describe("tooling/studio-digest", () => {
  it("renders a healthy synchronized weekly digest", () => {
    const md = renderStudioDigest({
      projectName: "acme-app",
      generatedAt: "2026-12-06T08:00:00.000Z",
      healthUrl: "https://acme.vercel.app/api/v1/health",
      healthStatus: "ok",
      liveBuild: "92da160",
      latencyMs: 142,
      productionBranch: "production",
      productionSha: "92da160",
      unreleasedCount: 0,
      openPrCount: 1,
      claimedIssueCount: 0,
    });

    expect(md).toContain("## Studio Digest — acme-app");
    expect(md).toContain("HTTP 200 (`92da160`, 142ms)");
    expect(md).toContain("synchronized with `main`");
  });

  it("alerts loudly when live build SHA drifts from origin/production", () => {
    const md = renderStudioDigest({
      projectName: "acme-app",
      generatedAt: "2026-12-06T08:00:00.000Z",
      healthUrl: "https://acme.vercel.app/api/v1/health",
      healthStatus: "ok",
      liveBuild: "fea6aff",
      latencyMs: 98,
      productionBranch: "production",
      productionSha: "92da160",
      unreleasedCount: 0,
      openPrCount: 0,
      claimedIssueCount: 0,
    });

    expect(md).toContain("**Alert:** Live production SHA (`fea6aff`) does not match `origin/production` (`92da160`)");
  });
});
