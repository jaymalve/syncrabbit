import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@syncrabbit/engine-core",
    "@syncrabbit/node",
    "@syncrabbit/nextjs",
  ],
};

export default nextConfig;
