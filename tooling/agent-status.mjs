#!/usr/bin/env node
/**
 * Multi-Agent Live Radar (`pnpm agent:status`).
 *
 * Run as Step 0 before starting, resuming, or merging work so concurrent AI tools
 * immediately see:
 * - Live production health SHA vs. `origin/<productionBranch>` + unreleased queue on `main`
 * - Open PRs and exact locked file paths (DO NOT overlap)
 * - Active `agent:claimed` issues
 * - Latest commits on `origin/main`
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkpointStatus } from "./generate-state.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const studioConfig = JSON.parse(readFileSync(path.join(repoRoot, "studio.config.json"), "utf8"));
const prodBranch = studioConfig.productionBranch || "production";
const healthUrl = studioConfig.healthUrl || "";

function run(cmd, args) {
  try {
    return execFileSync(cmd, args, {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

run("git", [
  "fetch",
  "origin",
  "+refs/heads/main:refs/remotes/origin/main",
  `+refs/heads/${prodBranch}:refs/remotes/origin/${prodBranch}`,
  "--quiet",
]);

const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]) || "unknown";
const recentMain = run("git", ["log", "--oneline", "-n", "5", "origin/main"]);
const prodBranchSha = run("git", ["rev-parse", "--short", `origin/${prodBranch}`]);
const unreleasedRaw = prodBranchSha
  ? run("git", [
      "log",
      "--oneline",
      "--grep=^chore(state):",
      "--invert-grep",
      `${prodBranchSha}..origin/main`,
    ])
  : "";
const unreleasedCommits = unreleasedRaw ? unreleasedRaw.split("\n").filter(Boolean) : [];

let prodBuild = healthUrl ? "unknown" : "not configured";
if (healthUrl) {
  try {
    const res = await fetch(healthUrl, { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      const json = await res.json();
      if (typeof json?.build === "string") prodBuild = json.build;
    }
  } catch {
    // ignore offline / timeout
  }
}

const prodDrifted = Boolean(
  prodBranchSha &&
    healthUrl &&
    prodBuild !== "unknown" &&
    !prodBranchSha.startsWith(prodBuild) &&
    !prodBuild.startsWith(prodBranchSha),
);
const releaseStatus = prodDrifted ? "RED ALERT (PROD DRIFT)" : (!prodBranchSha || prodBuild === "unknown" ? "UNKNOWN" : "NO DRIFT DETECTED");

const claimedRaw = run("gh", [
  "issue",
  "list",
  "--label",
  "agent:claimed",
  "--state",
  "open",
  "--json",
  "number,title,updatedAt,comments",
  "--limit","1000",
]);

const prsRaw = run("gh", [
  "pr",
  "list",
  "--state",
  "open",
  "--json",
  "number,title,headRefName,updatedAt,files,body,isDraft,headRefOid,commits",
  "--limit","1000",
]);

console.log(`=== MULTI-AGENT LIVE RADAR (${studioConfig.projectName || "studio"}) ===`);
console.log(`Local branch: ${branch}`);
console.log(
  `Release Pipeline: [${releaseStatus}] live: ${prodBuild} | origin/${prodBranch}: ${prodBranchSha || "not created"} | unreleased on main: ${unreleasedCommits.length} commit(s)`,
);
if (prodDrifted) {
  console.log(
    `  WARNING: Live production build SHA trails origin/${prodBranch}! Check hosting deployment status before releasing again.`,
  );
} else if (unreleasedCommits.length > 0) {
  console.log(
    `  Release Queue: ${unreleasedCommits.length} merged commit(s) waiting on main. Run "Release to Production" workflow to ship.`,
  );
}
console.log("");

console.log("--- Open PRs & Touched Files (DO NOT overlap these scopes) ---");
if (!prsRaw || !claimedRaw) { console.error("UNKNOWN coordination: GitHub query failed; do not begin work."); process.exit(1); }
const prs = JSON.parse(prsRaw);
if (prs.length === 0) {
  console.log("  (none)");
} else {
  for (const pr of prs) {
    const files = (pr.files ?? []).map((f) => f.path);
    console.log(`  PR #${pr.number} [${pr.headRefName}] ${pr.isDraft?"DRAFT":"REVIEW"} ${pr.headRefOid}: ${pr.title}`);
    const task=(pr.body||"").match(/<!-- studio-task (\{[^\n]*\}) -->/);
    if(task) {
      console.log("    Declared task: "+task[1]);
      console.log("    "+checkpointStatus(pr.commits?.find(c=>c.oid===pr.headRefOid)?.committedDate,new Date().toISOString(),pr.isDraft));
    }
    if (files.length > 0) {
      console.log(`    Files: ${files.slice(0, 8).join(", ")}${files.length > 8 ? ` (+${files.length - 8} more)` : ""}`);
    }
  }
}

console.log("\n--- Active Claimed Issues (agent:claimed) ---");
const claimed = claimedRaw ? JSON.parse(claimedRaw) : [];
if (claimed.length === 0) {
  console.log("  (none)");
} else {
  for (const issue of claimed) {
    const lastComment = issue.comments?.[issue.comments.length - 1]?.body ?? "";
    const firstLine = lastComment.split("\n")[0]?.slice(0, 140) ?? "";
    console.log(`  Issue #${issue.number}: ${issue.title}`);
    if (firstLine) console.log(`    Lease: ${firstLine}`);
  }
}

console.log("\n--- Latest origin/main ---");
console.log(recentMain ? recentMain.split("\n").map((l) => `  ${l}`).join("\n") : "  (unavailable)");
