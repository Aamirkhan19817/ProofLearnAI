import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["unpdf"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
