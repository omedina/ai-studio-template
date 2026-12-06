import { Linter } from "eslint";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import plugin from "../eslint-plugin-studio-boundaries.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function lintSnippet(code: string, relFile: string) {
  const linter = new Linter({ cwd: REPO_ROOT });
  return linter.verify(
    code,
    [
      {
        files: ["**/*.ts", "**/*.tsx"],
        languageOptions: { ecmaVersion: 2023, sourceType: "module" },
        plugins: { "studio-boundaries": plugin },
        rules: { "studio-boundaries/enforce-dag": "error" },
      },
    ],
    { filename: path.join(REPO_ROOT, relFile) },
  );
}

describe("studio-boundaries/enforce-dag", () => {
  it("allows apps/web to import @studio/core", () => {
    const msgs = lintSnippet('import { buildHealthPayload } from "@studio/core";', "apps/web/app/page.tsx");
    expect(msgs).toHaveLength(0);
  });

  it("forbids framework imports inside pure packages/core", () => {
    const msgs = lintSnippet('import { NextResponse } from "next/server";', "packages/core/src/health.ts");
    expect(msgs).toHaveLength(1);
    expect(msgs[0]?.messageId).toBe("frameworkInPure");
  });

  it("forbids relative cross-package imports", () => {
    const msgs = lintSnippet('import { buildHealthPayload } from "../../../packages/core/src/health";', "apps/web/app/page.tsx");
    expect(msgs).toHaveLength(1);
    expect(msgs[0]?.messageId).toBe("relativeCrossPackage");
  });
});
