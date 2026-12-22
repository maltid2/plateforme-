import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Site 100 % statique : le dossier `out/` s'héberge n'importe où.
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
