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

import { collectLiveStudioState, renderStateMarkdown } from "./generate-state.mjs";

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

const snapshot = collectLiveStudioState(repoRoot);
console.log(`=== MULTI-AGENT LIVE RADAR (${studioConfig.projectName || "studio"}) ===`);
console.log(`Local branch: ${branch} | Production health: ${releaseStatus} | live: ${prodBuild} | origin/${prodBranch}: ${prodBranchSha || "unknown"} | unreleased: ${unreleasedCommits.length}`);
console.log(renderStateMarkdown(snapshot));
if (snapshot.coordinationUnknown) process.exitCode = 1;
