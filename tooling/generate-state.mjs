#!/usr/bin/env node
/**
 * Live Studio Whiteboard Generator (`STATE.md`).
 *
 * Keeps a lean, git-tracked snapshot of active multi-agent work at the repo root
 * so ANY AI tool opening this repo knows on Turn 1:
 * - Release pipeline state (`origin/production` SHA & unreleased `main` queue)
 * - Open PRs & exact locked file paths (DO NOT overlap)
 * - Active `agent:claimed` issues & `agent:ready` queue
 * - Recently shipped commits on `main`
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * @typedef {{
 *   generatedAt: string;
 *   coordinationUnknown?: boolean;
 *   releaseUnknown?: boolean;
 *   productionSha?: string | null;
 *   unreleasedCount?: number;
 *   openPrs: Array<{ number: number; title: string; branch: string; files: string[]; checkpointAt?: string; task?: number; draft?: boolean }>;
 *   claimedIssues: Array<{ number: number; title: string; lease: string }>;
 *   readyIssues: Array<{ number: number; title: string }>;
 *   recentCommits: string[];
 * }} StudioStateSnapshot
 */

/**
 * Pure, deterministic Markdown renderer for `STATE.md`.
 * @param {StudioStateSnapshot} snap
 * @returns {string}
 */
export function checkpointStatus(at, now, draft = true) {
  const minutes = Math.floor((Date.parse(now) - Date.parse(at)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return "checkpoint age unknown";
  return `${minutes}m since head commit${draft && minutes >= 30 ? " — stale candidate; verify owner before takeover" : ""}`;
}

export function renderStateMarkdown(snap) {
  const prodLabel = snap.productionSha ? `\`${snap.productionSha}\`` : "not initialized";
  const unreleased = snap.unreleasedCount ?? 0;
  const releaseSummary =
    !snap.productionSha || snap.releaseUnknown ? "UNKNOWN — cannot verify release pointers" : unreleased > 0
      ? `production ${prodLabel} · **${unreleased} unreleased commit(s) on \`main\`** (run *Release to Production* workflow to ship)`
      : `production ${prodLabel} · in sync with \`main\``;

  const lines = [
    "# Live Studio Whiteboard (`STATE.md`)",
    "",
    "> **Auto-maintained by `.github/workflows/sync-state.yml` — do not hand-edit.**",
    `> Last synced: \`${snap.generatedAt}\` · Any AI tool opening this repo should read this file first so parallel agents never collide.`,
    `> **Release Pipeline:** ${releaseSummary}`,
    "",
    "## 1. Open PRs & Locked Files (DO NOT overlap these paths)",
  ];

  if (snap.coordinationUnknown) {
    lines.push("- UNKNOWN — coordination query failed. Do not start work.");
  } else if (snap.openPrs.length === 0) {
    lines.push("- No open PRs reported; check live task claims before editing.");
  } else {
    for (const pr of snap.openPrs) {
      const fileSummary =
        pr.files.length > 0
          ? ` — locked: ${pr.files.slice(0, 8).map((f) => `\`${f}\``).join(", ")}${pr.files.length > 8 ? ` (+${pr.files.length - 8} more)` : ""}`
          : "";
      lines.push(`- **PR #${pr.number}** (\`${pr.branch}\`): ${pr.title}${fileSummary}${pr.task ? ` — task #${pr.task} · ${checkpointStatus(pr.checkpointAt, snap.generatedAt, pr.draft)}` : ""}`);
    }
  }

  lines.push("", "## 2. Active Claimed Issues (`agent:claimed`)");
  if (snap.coordinationUnknown) {
    lines.push("- UNKNOWN — do not assume ownership is available.");
  } else if (snap.claimedIssues.length === 0) {
    lines.push("- None currently claimed.");
  } else {
    for (const issue of snap.claimedIssues) {
      const lease = issue.lease ? ` — *${issue.lease}*` : "";
      lines.push(`- **#${issue.number}**: ${issue.title}${lease}`);
    }
  }

  lines.push("", "## 3. Ready Queue (`agent:ready`)");
  if (snap.coordinationUnknown) {
    lines.push("- UNKNOWN");
  } else if (snap.readyIssues.length === 0) {
    lines.push("- Queue is empty — inspect `docs/IDEAS.md` for next high-leverage work.");
  } else {
    for (const issue of snap.readyIssues) {
      lines.push(`- **#${issue.number}**: ${issue.title}`);
    }
  }

  lines.push("", "## 4. Recently Shipped on `main`");
  if (snap.recentCommits.length === 0) {
    lines.push("- (unavailable)");
  } else {
    for (const c of snap.recentCommits.slice(0, 8)) {
      lines.push(`- \`${c.slice(0, 7)}\` ${c.slice(8)}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

function runCmd(cmd, args, cwd) {
  try {
    return execFileSync(cmd, args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

/**
 * Collect live repository & GitHub state using `git` and `gh` CLI.
 * @param {string} repoRoot
 * @returns {StudioStateSnapshot}
 */
export function collectLiveStudioState(repoRoot) {
  const studioConfig = JSON.parse(readFileSync(path.join(repoRoot, "studio.config.json"), "utf8"));
  const prodBranch = studioConfig.productionBranch || "production";

  const recentRaw = runCmd(
    "git",
    ["log", "--oneline", "-n", "20", "--grep=^chore(state):", "--invert-grep", "origin/main"],
    repoRoot,
  );
  const recentCommits = recentRaw
    ? recentRaw
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 8)
    : [];

  const prsJson = runCmd(
    "gh",
    ["pr", "list", "--state", "open", "--limit", "1000", "--json", "number,title,headRefName,files,body,headRefOid,isDraft,commits"],
    repoRoot,
  );
  const openPrs = prsJson
    ? JSON.parse(prsJson).map((pr) => ({
        number: pr.number,
        checkpointAt: pr.commits?.find(c => c.oid === pr.headRefOid)?.committedDate,
        task: JSON.parse(pr.body?.match(/<!-- studio-task (\{[^\n]*\}) -->/)?.[1] || "{}").issue,
        draft: pr.isDraft,
        title: pr.title,
        branch: pr.headRefName + " @ " + pr.headRefOid + (pr.isDraft ? " (draft)" : ""),
        files: [...(pr.files ?? []).map((f) => f.path), ...((pr.body||"").match(/<!-- studio-task (\{[^\n]*\}) -->/) ? JSON.parse(pr.body.match(/<!-- studio-task (\{[^\n]*\}) -->/)[1]).scope : [])],
      }))
    : [];

  const claimedJson = runCmd(
    "gh",
    ["issue", "list", "--label", "agent:claimed", "--state", "open", "--limit", "1000", "--json", "number,title,comments"],
    repoRoot,
  );
  const claimedIssues = claimedJson
    ? JSON.parse(claimedJson).map((i) => {
        const last = i.comments?.[i.comments.length - 1]?.body ?? "";
        return {
          number: i.number,
          title: i.title,
          lease: last.split("\n")[0]?.slice(0, 120) ?? "",
        };
      })
    : [];

  const readyJson = runCmd(
    "gh",
    ["issue", "list", "--label", "agent:ready", "--state", "open", "--limit", "1000", "--json", "number,title"],
    repoRoot,
  );
  const readyIssues = readyJson
    ? JSON.parse(readyJson).map((i) => ({ number: i.number, title: i.title }))
    : [];

  const productionSha = runCmd("git", ["rev-parse", "--short", `origin/${prodBranch}`], repoRoot) || null;
  const unreleasedRaw = productionSha
    ? runCmd(
        "git",
        ["log", "--oneline", "--grep=^chore(state):", "--invert-grep", `${productionSha}..origin/main`],
        repoRoot,
      )
    : "";
  const unreleasedCount = unreleasedRaw ? unreleasedRaw.split("\n").filter(Boolean).length : 0;

  return {
    generatedAt: new Date().toISOString(),
    coordinationUnknown: !prsJson || !claimedJson || !readyJson,
    releaseUnknown: !productionSha,
    productionSha,
    unreleasedCount,
    openPrs,
    claimedIssues,
    readyIssues,
    recentCommits,
  };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const snap = collectLiveStudioState(repoRoot);
  const md = renderStateMarkdown(snap);
  if (process.argv.includes("--write")) {
    writeFileSync(path.join(repoRoot, "STATE.md"), md, "utf8");
    console.log("Updated STATE.md");
  } else {
    console.log(md);
  }
}
