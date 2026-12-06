#!/usr/bin/env node
/**
 * Weekly Studio Health Digest (`pnpm studio:digest`).
 *
 * Runs with zero custom secrets: reads `studio.config.json`, probes `healthUrl`
 * (status, live build SHA, response latency), compares against `origin/production`,
 * counts unreleased commits on `main`, and summarizes open PRs / claimed issues.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * @typedef {{
 *   projectName: string;
 *   generatedAt: string;
 *   healthUrl: string;
 *   healthStatus: "ok" | "degraded" | "unconfigured";
 *   liveBuild: string;
 *   latencyMs: number | null;
 *   productionBranch: string;
 *   productionSha: string | null;
 *   unreleasedCount: number;
 *   openPrCount: number;
 *   claimedIssueCount: number;
 * }} StudioDigestSnapshot
 */

/**
 * Pure Markdown renderer for the weekly Studio Digest GitHub Issue.
 * @param {StudioDigestSnapshot} snap
 * @returns {string}
 */
export function renderStudioDigest(snap) {
  const drifted = Boolean(
    snap.productionSha &&
      snap.healthStatus === "ok" &&
      snap.liveBuild !== "unknown" &&
      !snap.productionSha.startsWith(snap.liveBuild) &&
      !snap.liveBuild.startsWith(snap.productionSha),
  );

  const healthBadge =
    snap.healthStatus === "unconfigured"
      ? "Not configured (`healthUrl` empty in `studio.config.json`)"
      : snap.healthStatus === "ok"
        ? `HTTP 200 (\`${snap.liveBuild}\`${snap.latencyMs !== null ? `, ${snap.latencyMs}ms` : ""})`
        : "Degraded / Unreachable";

  const lines = [
    `## Studio Digest — ${snap.projectName}`,
    "",
    `**Production Build:** ${healthBadge}`,
    `- **Generated:** \`${snap.generatedAt}\``,
    `- **Release Pointer (\`origin/${snap.productionBranch}\`):** ${snap.productionSha ? `\`${snap.productionSha}\`` : "not initialized"}`,
    `- **Unreleased Queue (\`main\`):** ${snap.unreleasedCount} commit(s)`,
    `- **Open PRs:** ${snap.openPrCount} · **Claimed Issues:** ${snap.claimedIssueCount}`,
    "",
  ];

  if (drifted) {
    lines.push(
      `> **Alert:** Live production SHA (\`${snap.liveBuild}\`) does not match \`origin/${snap.productionBranch}\` (\`${snap.productionSha}\`). Check your hosting dashboard.`,
      "",
    );
  } else if (snap.unreleasedCount > 0) {
    lines.push(
      `> **Ready to ship:** ${snap.unreleasedCount} verified commit(s) are queued on \`main\`. Run **Actions → Release to Production** when ready.`,
      "",
    );
  } else {
    lines.push("> **Status:** Production is healthy and synchronized with `main`.", "");
  }

  return lines.join("\n");
}

function runCmd(cmd, args, cwd) {
  try {
    return execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const config = JSON.parse(readFileSync(path.join(repoRoot, "studio.config.json"), "utf8"));
  const prodBranch = config.productionBranch || "production";
  const healthUrl = config.healthUrl || "";

  runCmd(
    "git",
    [
      "fetch",
      "origin",
      "+refs/heads/main:refs/remotes/origin/main",
      `+refs/heads/${prodBranch}:refs/remotes/origin/${prodBranch}`,
      "--quiet",
    ],
    repoRoot,
  );

  const productionSha = runCmd("git", ["rev-parse", "--short", `origin/${prodBranch}`], repoRoot) || null;
  const unreleasedRaw = productionSha
    ? runCmd("git", ["log", "--oneline", "--grep=^chore(state):", "--invert-grep", `${productionSha}..origin/main`], repoRoot)
    : "";
  const unreleasedCount = unreleasedRaw ? unreleasedRaw.split("\n").filter(Boolean).length : 0;

  const prsRaw = runCmd("gh", ["pr", "list", "--state", "open", "--json", "number"], repoRoot);
  const openPrCount = prsRaw ? JSON.parse(prsRaw).length : 0;

  const claimedRaw = runCmd("gh", ["issue", "list", "--label", "agent:claimed", "--state", "open", "--json", "number"], repoRoot);
  const claimedIssueCount = claimedRaw ? JSON.parse(claimedRaw).length : 0;

  /** @type {"ok" | "degraded" | "unconfigured"} */
  let healthStatus = healthUrl ? "degraded" : "unconfigured";
  let liveBuild = "unknown";
  /** @type {number | null} */
  let latencyMs = null;

  if (healthUrl) {
    const start = Date.now();
    try {
      const res = await fetch(healthUrl, { signal: AbortSignal.timeout(5000) });
      latencyMs = Date.now() - start;
      if (res.ok) {
        const json = await res.json();
        healthStatus = "ok";
        if (typeof json?.build === "string") liveBuild = json.build;
      }
    } catch {
      latencyMs = Date.now() - start;
    }
  }

  const md = renderStudioDigest({
    projectName: config.projectName || "studio",
    generatedAt: new Date().toISOString(),
    healthUrl,
    healthStatus,
    liveBuild,
    latencyMs,
    productionBranch: prodBranch,
    productionSha,
    unreleasedCount,
    openPrCount,
    claimedIssueCount,
  });

  console.log(md);
}
