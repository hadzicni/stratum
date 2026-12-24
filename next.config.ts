import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the Docker image uses the standalone server.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  // The views that the week replaced, for bookmarks.
  redirects: async () => [
    { source: "/upcoming", destination: "/", permanent: false },
  ],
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
