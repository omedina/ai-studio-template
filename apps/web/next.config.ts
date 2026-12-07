import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@studio/core"],
  // The studio keeps hand-written AGENTS.md files. Next would otherwise append
  // its own agent rules on every dev and build.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
