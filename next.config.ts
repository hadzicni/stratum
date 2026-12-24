import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the Docker image uses the standalone server.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  // Where the week and the view it replaced used to be, for bookmarks.
  redirects: async () => [
    { source: "/upcoming", destination: "/week", permanent: false },
    {
      source: "/",
      has: [{ type: "query", key: "day" }],
      destination: "/week",
      permanent: false,
    },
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
