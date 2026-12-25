import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // the old production address; preview deployments have other hosts and stay reachable
      {
        source: "/:path*",
        has: [{ type: "host", value: "ssc-website-black\\.vercel\\.app" }],
        destination: "https://www.snussc.com/:path*",
        permanent: true,
      },
      // the MyChip project page moved under its program
      { source: "/:locale(ko|en)/projects", destination: "/:locale/programs/chip-design/mychip-2026-fall", permanent: true },
    ];
  },
  images: {
    qualities: [75, 90],
  },
};

export default nextConfig;
