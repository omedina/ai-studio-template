import { describe, expect, it } from "vitest";
import { renderStateMarkdown, checkpointStatus } from "../generate-state.mjs";

describe("tooling/generate-state", () => {
  it("renders release status, open PR locks, claimed issues, ready queue, and commits", () => {
    const md = renderStateMarkdown({
      generatedAt: "2026-12-06T00:00:00.000Z",
      productionSha: "92da160",
      unreleasedCount: 2,
      openPrs: [
        {
          number: 12,
          title: "Add onboarding flow",
          branch: "feat/onboarding",
          files: ["apps/web/app/page.tsx"],
        },
      ],
      claimedIssues: [{ number: 11, title: "Design onboarding", lease: "Claimed by agent at 2026-12-06T00:00Z" }],
      readyIssues: [{ number: 14, title: "Add telemetry" }],
      recentCommits: ["92da160 feat: add health route"],
    });

    expect(md).toContain("production `92da160`");
    expect(md).toContain("**2 unreleased commit(s) on `main`**");
    expect(md).toContain("PR #12");
    expect(md).toContain("`apps/web/app/page.tsx`");
    expect(md).toContain("#11");
    expect(md).toContain("#14");
    expect(md).toContain("`92da160`");
  });

  it("renders clean empty states when synchronized and idle", () => {
    const md = renderStateMarkdown({
      generatedAt: "2026-12-06T00:00:00.000Z",
      productionSha: "92da160",
      unreleasedCount: 0,
      openPrs: [],
      claimedIssues: [],
      readyIssues: [],
      recentCommits: [],
    });

    expect(md).toContain("in sync with `main`");
    expect(md).toContain("No open PRs reported; check live task claims before editing.");
    expect(md).toContain("None currently claimed.");
  });
});


it("unavailable coordination never appears idle", () => {
  const md = renderStateMarkdown({generatedAt: "2026-12-06T00:00:00Z", coordinationUnknown: true, openPrs: [], claimedIssues: [], readyIssues: [], recentCommits: []});
  expect(md).toContain("UNKNOWN");
  expect(md).not.toContain("None currently claimed.");
});

it("distinguishes stale draft candidates from verified interruption", () => {
  expect(checkpointStatus("2026-12-06T00:00:00Z","2026-12-06T00:30:00Z")).toContain("verify owner before takeover");
  expect(checkpointStatus("2026-12-06T00:00:00Z","2026-12-06T00:30:00Z",false)).not.toContain("stale candidate");
  expect(checkpointStatus("", "2026-12-06T00:30:00Z")).toContain("unknown");
});

it("renders snapshots as advisory rather than authoritative locks", () => {
  const md = renderStateMarkdown({generatedAt:"2026-12-07T00:00:00Z",openPrs:[],claimedIssues:[],readyIssues:[],recentCommits:[]});
  expect(md).toContain("Read-only snapshot");
  expect(md).toContain("Recheck live coordination");
});
