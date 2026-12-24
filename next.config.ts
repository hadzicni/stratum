import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the Docker image uses the standalone server.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  poweredByHeader: false,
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
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // Everything is private, so search engines should not even list the sign-in.
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        // Another site could put the app in a frame and make the user click in it unnoticed.
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        // A site that a page links to does not have to know where the link was.
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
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
