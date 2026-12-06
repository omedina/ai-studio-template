#!/usr/bin/env node
/**
 * Architecture & Governance Guardrail Verifier (`pnpm verify:arch`).
 *
 * Ensures core studio invariants stay intact across high-velocity AI PRs:
 * 1. Required AI operating files exist (`AGENTS.md`, `STATE.md`, `studio.config.json`, `docs/...`, `.github/workflows/...`).
 * 2. `CLAUDE.md` is not added (keeps `AGENTS.md` as the single vendor-neutral entry).
 * 3. `apps/web/vercel.json` disables non-production Git deploys (`"*": false`) and does NOT define `ignoreCommand`.
 * 4. `packages/core` remains framework-agnostic (no imports from `next` or `react`).
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function walkTsFiles(dir) {
  const results = [];
  if (!existsSync(dir)) return results;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (entry.endsWith(".ts") || entry.endsWith(".tsx")) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Run all architectural invariant checks and return a list of violation messages.
 * @param {string} repoRoot
 * @returns {string[]}
 */
export function runAllArchChecks(repoRoot) {
  const errors = [];

  const requiredFiles = [
    "AGENTS.md",
    "GEMINI.md",
    "STATE.md",
    "studio.config.json",
    "docs/AGENT_PLAYBOOK.md",
    "docs/PRODUCT_TASTE.md",
    "docs/EXPERIMENTS.md",
    "docs/INTEGRATIONS.md",
    ".github/workflows/ci.yml",
    ".github/workflows/release.yml",
    ".github/workflows/sync-state.yml",
    ".github/workflows/adversarial-review.yml",
    ".github/workflows/studio-digest.yml",
  ];

  for (const rel of requiredFiles) {
    if (!existsSync(path.join(repoRoot, rel))) {
      errors.push(`Missing required studio foundation file: ${rel}`);
    }
  }

  if (existsSync(path.join(repoRoot, "CLAUDE.md"))) {
    errors.push("Do not add CLAUDE.md — keep AGENTS.md as the single vendor-neutral AI entry point.");
  }

  const vercelConfigPath = path.join(repoRoot, "apps/web/vercel.json");
  if (existsSync(vercelConfigPath)) {
    const vercelCfg = JSON.parse(readFileSync(vercelConfigPath, "utf8"));
    if (vercelCfg?.git?.deploymentEnabled?.["*"] !== false) {
      errors.push('apps/web/vercel.json must keep git.deploymentEnabled["*"] = false to protect deploy quotas.');
    }
    if ("ignoreCommand" in vercelCfg) {
      errors.push("apps/web/vercel.json must not set ignoreCommand — production promotions should always deploy.");
    }
  }

  const coreFiles = walkTsFiles(path.join(repoRoot, "packages/core/src"));
  for (const file of coreFiles) {
    const src = readFileSync(file, "utf8");
    if (/from\s+["'](next|react|react-dom)(\/|["'])/.test(src)) {
      errors.push(
        `packages/core must remain framework-agnostic (found Next/React import in ${path.relative(repoRoot, file)}).`,
      );
    }
  }

  return errors;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const errors = runAllArchChecks(repoRoot);
  if (errors.length > 0) {
    console.error("Architecture verification failed:");
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log("Architecture verification passed.");
}
