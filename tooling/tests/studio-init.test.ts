import { describe, expect, it } from "vitest";
import { normalizeProjectSlug, parseInitArgs } from "../studio-init.mjs";

describe("tooling/studio-init", () => {
  it("normalizes project names into clean kebab-case slugs", () => {
    expect(normalizeProjectSlug("My Cool App!!")).toBe("my-cool-app");
    expect(normalizeProjectSlug("  Studio_OS 2.0  ")).toBe("studio-os-2-0");
  });

  it("parses CLI flags cleanly", () => {
    const parsed = parseInitArgs([
      "--name",
      "acme-app",
      "--health-url",
      "https://acme.vercel.app/api/v1/health",
      "--create-labels",
      "--init-production",
    ]);

    expect(parsed).toEqual({
      name: "acme-app",
      healthUrl: "https://acme.vercel.app/api/v1/health",
      productionBranch: "production",
      createLabels: true,
      initProduction: true,
    });
  });
});

import { isSourceTemplate } from "../studio-init.mjs";

it("blocks the source template identity, not a generated project", () => {
  expect(isSourceTemplate("https://github.com/omedina/ai-studio-template.git")).toBe(true);
  expect(isSourceTemplate("git@github.com:omedina/ai-studio-template.git")).toBe(true);
  expect(isSourceTemplate("ssh://git@github.com/omedina/AI-STUDIO-TEMPLATE")).toBe(true);
  expect(isSourceTemplate("https://github.com/omedina/one-good-thing.git")).toBe(false);
});
