import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the MyChip project page moved under its program
  async redirects() {
    return [{ source: "/:locale(ko|en)/projects", destination: "/:locale/programs/chip-design/mychip-2026-fall", permanent: true }];
  },
  images: {
    qualities: [75, 90],
  },
};

export default nextConfig;
