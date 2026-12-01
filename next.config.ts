// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ✅ Nếu cần tăng limit body size cho upload lớn
  onDemandEntries: {
    maxInactiveAge: 60 * 1000, // 60 seconds
    pagesBufferLength: 5,
  },

  // ✅ Webpack config nếu cần
  webpack: (config) => {
    return config;
  },
};

export default nextConfig;
