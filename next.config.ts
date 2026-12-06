import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Paylaşım görsellerinin okuduğu yazı tipi dosyaları sunucu paketine dahil edilsin
  outputFileTracingIncludes: {
    "/opengraph-image": ["./assets/fonts/**"],
    "/urun/[id]/opengraph-image": ["./assets/fonts/**"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.dsmcdn.com" },
      { protocol: "https", hostname: "m.media-amazon.com" },
    ],
  },
};

export default nextConfig;
