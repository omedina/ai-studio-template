#!/usr/bin/env node
/**
 * Zero-API-Key Adversarial PR Reviewer (`pnpm review:pr`).
 *
 * Audits a PR diff against architecture invariants, Tier 2 protected surfaces,
 * test coverage discipline, and secret hygiene. Runs deterministically in
 * GitHub Actions or locally with zero API keys required.
 */

import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runAllArchChecks } from "./verify-arch.mjs";

const TIER2_PROTECTED_PATTERNS = [
  /^AGENTS\.md$/,
  /^GEMINI\.md$/,
  /^docs\/PRODUCT_TASTE\.md$/,
  /^docs\/AGENT_PLAYBOOK\.md$/,
  /^docs\/adr\//,
  /^\.github\//,
  /^packages\/db\/src\/schema\//,
  /^packages\/db\/migrations\//,
];

const SECRET_LINE_PATTERNS = [
  { regex: /\bsk-[A-Za-z0-9]{20,}\b/, label: "OpenAI-style secret key" },
  { regex: /\bghp_[A-Za-z0-9]{20,}\b/, label: "GitHub personal access token" },
  { regex: /\bAIza[0-9A-Za-z_-]{30,}\b/, label: "Google API key" },
  { regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, label: "Private key block" },
];

/**
 * @typedef {{
 *   severity: "blocker" | "warning" | "info";
 *   category: string;
 *   message: string;
 * }} ReviewFinding
 */

/**
 * Pure, unit-testable PR diff auditor.
 *
 * @param {{
 *   changedFiles: string[];
 *   addedLinesByFile?: Record<string, string[]>;
 *   archViolations?: string[];
 * }} input
 * @returns {{
 *   verdict: "PASS" | "WARN" | "BLOCK";
 *   tier: "risk:tier-0" | "risk:tier-1" | "risk:tier-2";
 *   findings: ReviewFinding[];
 * }}
 */
export function auditPrDiff(input) {
  /** @type {ReviewFinding[]} */
  const findings = [];
  const files = input.changedFiles;
  const addedLinesByFile = input.addedLinesByFile ?? {};

  // 1. Architecture invariants (hard blockers)
  for (const v of input.archViolations ?? []) {
    findings.push({ severity: "blocker", category: "Architecture", message: v });
  }

  // 2. Secret-leak hygiene (hard blockers)
  for (const [file, lines] of Object.entries(addedLinesByFile)) {
    if (file.includes(".test.") || file.endsWith(".md")) continue;
    for (const line of lines) {
      for (const { regex, label } of SECRET_LINE_PATTERNS) {
        if (regex.test(line)) {
          findings.push({
            severity: "blocker",
            category: "Secret Hygiene",
            message: `Possible ${label} detected in added line of \`${file}\`. Remove immediately and rotate if real.`,
          });
        }
      }
    }
  }

  // 3. Tier 2 protected surface check
  const tier2Files = files.filter((f) => TIER2_PROTECTED_PATTERNS.some((p) => p.test(f)));
  if (tier2Files.length > 0) {
    findings.push({
      severity: "info",
      category: "Tier 2 Surface",
      message: `Touches protected governance/CI/schema surface(s): ${tier2Files.map((f) => `\`${f}\``).join(", ")}. Confirm no security boundaries or release gates were weakened.`,
    });
  }

  // 4. Test coverage discipline
  const touchedLogic = files.some(
    (f) =>
      (f.startsWith("packages/core/src/") || f.startsWith("apps/web/app/api/")) &&
      !f.includes(".test.") &&
      !f.endsWith(".md"),
  );
  const touchedTests = files.some((f) => f.includes(".test.") || f.includes(".spec."));
  if (touchedLogic && !touchedTests) {
    findings.push({
      severity: "warning",
      category: "Test Coverage",
      message:
        "Modified core logic or API routes without adding or updating a unit test (`*.test.ts`). Add a test or note why coverage is unchanged.",
    });
  }

  // Classify Risk Tier
  const isDocsOrTestsOnly =
    files.length > 0 &&
    files.every((f) => f.endsWith(".md") || f.includes(".test.") || f.includes(".spec.") || f === "llms.txt");

  /** @type {"risk:tier-0" | "risk:tier-1" | "risk:tier-2"} */
  const tier = tier2Files.length > 0 ? "risk:tier-2" : isDocsOrTestsOnly ? "risk:tier-0" : "risk:tier-1";

  const hasBlocker = findings.some((f) => f.severity === "blocker");
  const hasWarning = findings.some((f) => f.severity === "warning");
  const verdict = hasBlocker ? "BLOCK" : hasWarning ? "WARN" : "PASS";

  return { verdict, tier, findings };
}

/**
 * Render the sticky PR comment Markdown.
 * @param {ReturnType<typeof auditPrDiff>} result
 * @param {string[]} changedFiles
 */
export function renderReviewMarkdown(result, changedFiles) {
  const icon = result.verdict === "BLOCK" ? "🔴" : result.verdict === "WARN" ? "🟡" : "🟢";
  const lines = [
    "<!-- ai-studio:adversarial-review -->",
    `## ${icon} Adversarial PR Review — **${result.verdict}**`,
    "",
    `- **Auto-classified Risk Tier:** \`${result.tier}\``,
    `- **Changed files:** ${changedFiles.length}`,
    "",
  ];

  if (result.findings.length === 0) {
    lines.push("No issues found. Architecture invariants, secret hygiene, and test discipline look clean.");
  } else {
    lines.push("### Findings");
    for (const f of result.findings) {
      const badge = f.severity === "blocker" ? "BLOCKER" : f.severity === "warning" ? "WARN" : "INFO";
      lines.push(`- **[${badge}] ${f.category}:** ${f.message}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

function runGit(args, cwd) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const baseRef = process.env.GITHUB_BASE_REF || "main";
  const diffRange = `origin/${baseRef}...HEAD`;

  const filesRaw = runGit(["diff", "--name-only", diffRange], repoRoot);
  const changedFiles = filesRaw ? filesRaw.split("\n").filter(Boolean) : [];

  /** @type {Record<string, string[]>} */
  const addedLinesByFile = {};
  for (const file of changedFiles) {
    const patch = runGit(["diff", "-U0", diffRange, "--", file], repoRoot);
    const added = patch
      .split("\n")
      .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
      .map((l) => l.slice(1));
    if (added.length > 0) addedLinesByFile[file] = added;
  }

  const archViolations = runAllArchChecks(repoRoot);
  const result = auditPrDiff({ changedFiles, addedLinesByFile, archViolations });
  console.log(renderReviewMarkdown(result, changedFiles));
  if (result.verdict === "BLOCK") process.exit(1);
}
