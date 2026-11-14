import type { NextConfig } from "next";

const isExport = process.env.OUTPUT_EXPORT === "true";

const nextConfig: NextConfig = {
  ...(isExport ? { output: "export" as const } : { cacheComponents: true, partialPrefetching: true }),
  // Files named *.dev.ts (e.g. the local mandi-prices API route) exist only for `next dev`.
  // The static export (Firebase) uses the default extensions, so it never includes them.
  ...(isExport ? {} : { pageExtensions: ["tsx", "ts", "jsx", "js", "dev.ts"] }),
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
