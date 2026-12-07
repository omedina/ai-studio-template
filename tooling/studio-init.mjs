#!/usr/bin/env node
/**
 * Automated Studio Initializer (`pnpm studio:init`).
 *
 * Designed to be run by the user's AI agent (via BOOTSTRAP.md) or directly by a human:
 *   pnpm studio:init --name my-app --health-url https://my-app.vercel.app/api/v1/health --create-labels --init-production
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function isSourceTemplate(remote) {
  return /(?:github\.com[/:])omedina\/ai-studio-template(?:\.git)?\/?$/i.test(remote.trim());
}

export const STANDARD_LABELS = [
  { name: "agent:ready", color: "0E8A16", description: "Scoped and ready for an AI builder to claim" },
  { name: "agent:claimed", color: "1D76DB", description: "Currently leased by an active AI agent" },
  { name: "risk:tier-0", color: "C5DEF5", description: "Tests, docs, lint/type fixes, internal refactors" },
  { name: "risk:tier-1", color: "FBCA04", description: "UI/UX polish, non-breaking features, tuning" },
  { name: "risk:tier-2", color: "D93F0B", description: "DB/auth/RLS boundary or eval rubric — requires founder approval" },
  { name: "needs:founder", color: "B60205", description: "Escalated for founder decision or taste call" },
  { name: "rsi:telemetry", color: "5319E7", description: "Automated health digest or RSI ratchet telemetry" },
];

/**
 * Normalize a project name into a clean kebab-case slug.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeProjectSlug(raw) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

/**
 * Parse CLI flags for studio-init.
 * @param {string[]} argv
 */
export function parseInitArgs(argv) {
  let name = "";
  let healthUrl = "";
  let productionBranch = "production";
  let createLabels = false;
  let initProduction = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--name" && argv[i + 1]) {
      name = argv[++i] ?? "";
    } else if (arg === "--health-url" && argv[i + 1]) {
      healthUrl = argv[++i] ?? "";
    } else if (arg === "--production-branch" && argv[i + 1]) {
      productionBranch = argv[++i] ?? "production";
    } else if (arg === "--create-labels") {
      createLabels = true;
    } else if (arg === "--init-production") {
      initProduction = true;
    }
  }

  return { name, healthUrl, productionBranch, createLabels, initProduction };
}

function tryRun(cmd, args, cwd) {
  try {
    return {
      ok: true,
      out: execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(),
    };
  } catch (err) {
    return { ok: false, out: String(err instanceof Error ? err.message : err) };
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const args = parseInitArgs(process.argv.slice(2));
  const origin = tryRun("git", ["config", "--get", "remote.origin.url"], repoRoot);
  if (!origin.ok || !origin.out) {
    console.error("Cannot verify project identity. Configure a separate GitHub product repository before initialization.");
    process.exit(1);
  }
  if (isSourceTemplate(origin.out)) {
    console.error("Refusing to initialize source template. Generate a separate product repository and switch to it.");
    process.exit(1);
  }

  const configPath = path.join(repoRoot, "studio.config.json");
  const config = JSON.parse(readFileSync(configPath, "utf8"));

  if (args.name) {
    const slug = normalizeProjectSlug(args.name);
    if (!slug) {
      console.error("Invalid --name value. Use letters, numbers, and hyphens.");
      process.exit(1);
    }
    const oldScope = config.scope || "@studio";
    const newScope = `@${slug}`;
    config.projectName = slug;
    config.scope = newScope;

    // Update root package.json name & scripts
    const rootPkgPath = path.join(repoRoot, "package.json");
    const rootPkg = JSON.parse(readFileSync(rootPkgPath, "utf8"));
    rootPkg.name = slug;
    if (rootPkg.scripts?.dev) {
      rootPkg.scripts.dev = rootPkg.scripts.dev.replaceAll(oldScope, newScope);
    }
    writeFileSync(rootPkgPath, `${JSON.stringify(rootPkg, null, 2)}\n`, "utf8");

    // Update workspace package names and internal workspace:* references
    const pkgFiles = [
      "apps/web/package.json",
      "apps/web/next.config.ts",
      "packages/core/package.json",
      "tooling/package.json",
      "apps/web/app/api/v1/health/route.ts",
    ];
    for (const rel of pkgFiles) {
      const full = path.join(repoRoot, rel);
      if (existsSync(full)) {
        const content = readFileSync(full, "utf8").replaceAll(oldScope, newScope);
        writeFileSync(full, content, "utf8");
      }
    }
    console.log(`Renamed project to "${slug}" (workspace scope: ${newScope}).`);
  }

  if (args.healthUrl) {
    config.healthUrl = args.healthUrl.trim();
    console.log(`Configured healthUrl: ${config.healthUrl}`);
  }

  if (args.productionBranch) {
    config.productionBranch = args.productionBranch.trim();
  }

  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  console.log("Updated studio.config.json.");
  console.log("Bootstrap: populate docs/memory/product/IDENTITY.md from explicit founder intent before removing BOOTSTRAP.md. Never reset existing identity. Run pnpm memory:verify.");

  if (args.createLabels) {
    let created = 0;
    for (const label of STANDARD_LABELS) {
      const res = tryRun(
        "gh",
        ["label", "create", label.name, "--color", label.color, "--description", label.description, "--force"],
        repoRoot,
      );
      if (res.ok) created += 1;
    }
    console.log(`Synced ${created}/${STANDARD_LABELS.length} standard GitHub labels.`);
  }

  if (args.initProduction) {
    const branch = config.productionBranch || "production";
    const res = tryRun("git", ["push", "origin", `HEAD:refs/heads/${branch}`], repoRoot);
    if (res.ok) {
      console.log(`Initialized remote branch origin/${branch}.`);
    } else {
      console.log(`Skipped remote branch init (push main first, then run again): ${res.out.split("\n")[0]}`);
    }
  }

  console.log("\nNext step: verify with `pnpm install && pnpm lint && pnpm typecheck && pnpm verify:arch && pnpm test && pnpm build`.");
}
