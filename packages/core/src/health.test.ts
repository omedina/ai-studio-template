import { describe, expect, it } from "vitest";
import { buildHealthPayload } from "./health";

describe("buildHealthPayload", () => {
  it("shortens VERCEL_GIT_COMMIT_SHA to 7 chars for post-deploy verification", () => {
    const payload = buildHealthPayload({
      VERCEL_GIT_COMMIT_SHA: "92da160abcdef1234567890",
      VERCEL_ENV: "production",
    });

    expect(payload.status).toBe("ok");
    expect(payload.build).toBe("92da160");
    expect(payload.environment).toBe("production");
  });

  it("defaults cleanly in local development", () => {
    const payload = buildHealthPayload({});
    expect(payload.build).toBe("local");
    expect(payload.environment).toBe("development");
  });
});
