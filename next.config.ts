import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.*.*"],
  experimental: {
    // Keep dynamic routes fresh across tab switches while still allowing
    // static shell routes to cache briefly.
    staleTimes: { dynamic: 0, static: 300 },
  },
};

export default nextConfig;
