export interface HealthPayload {
  status: "ok";
  build: string;
  environment: string;
  timestamp: string;
}

/**
 * Pure health payload builder used by `/api/v1/health` and post-deploy verification.
 */
export function buildHealthPayload(env: Record<string, string | undefined>): HealthPayload {
  const rawSha = env.VERCEL_GIT_COMMIT_SHA ?? env.GITHUB_SHA ?? "local";
  const build = rawSha === "local" ? "local" : rawSha.slice(0, 7);
  const environment = env.VERCEL_ENV ?? env.NODE_ENV ?? "development";

  return {
    status: "ok",
    build,
    environment,
    timestamp: new Date().toISOString(),
  };
}
