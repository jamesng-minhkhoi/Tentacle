import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ["@libsql/client", "libsql"],
  experimental: { serverActions: { bodySizeLimit: "64mb" }, proxyClientMaxBodySize: "64mb" },
  cacheComponents: true,
  partialPrefetching: true,
  // Posts moved from Growth to Socials on 2026-12-23. Only Search stayed.
  redirects: async () => [
    { source: "/p/:product/socials/remix", destination: "/p/:product/socials/formats", permanent: false },
    // Sent posts are in the calendar since 2026-12-23.
    { source: "/p/:product/socials/sent", destination: "/p/:product/socials/calendar", permanent: false },
    // Taste and Voice became Knowledge on 2026-12-27.
    { source: "/p/:product/socials/taste", destination: "/p/:product/socials/knowledge", permanent: false },
    { source: "/p/:product/socials/taste/voice", destination: "/p/:product/socials/knowledge", permanent: false },
    { source: "/p/:product/growth/taste", destination: "/p/:product/socials/knowledge", permanent: false },
    { source: "/p/:product/growth/taste/voice", destination: "/p/:product/socials/knowledge", permanent: false },
    { source: "/p/:product/growth", destination: "/p/:product/socials", permanent: false },
    { source: "/p/:product/growth/:page((?!search(?:/|$)).*)", destination: "/p/:product/socials/:page", permanent: false },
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
