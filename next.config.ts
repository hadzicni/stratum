import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the Docker image uses the standalone server.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  // While developing. What is searched for is not to be in the log.
  logging: { incomingRequests: { ignore: [/^\/api\/search/] } },
  experimental: {
    // Lets the log say where in the code an error comes from.
    serverSourceMaps: true,
    // The longest page takes 1.5 MB if each character has three bytes.
    serverActions: { bodySizeLimit: "2mb" },
    // More than an import may have, which the proxy would cut off otherwise.
    proxyClientMaxBodySize: "25mb",
  },
  // Where views used to be, for bookmarks.
  redirects: async () => [
    { source: "/account", destination: "/profile", permanent: false },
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
