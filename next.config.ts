import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const isStaticExport = process.env.STATIC_EXPORT === "1";

const cspHeader = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
  "frame-src 'self' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://maps.gstatic.com",
  "connect-src 'self' https://challenges.cloudflare.com",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isStaticExport
    ? {
        output: "export",
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {
        async headers() {
          return [
            {
              source: "/(.*)",
              headers: [
                { key: "Content-Security-Policy", value: cspHeader },
                { key: "X-Content-Type-Options", value: "nosniff" },
                {
                  key: "Referrer-Policy",
                  value: "strict-origin-when-cross-origin",
                },
                {
                  key: "Permissions-Policy",
                  value: "geolocation=(self), camera=(), microphone=()",
                },
                { key: "X-Frame-Options", value: "DENY" },
              ],
            },
            {
              source: "/api/(.*)",
              headers: [
                { key: "Cache-Control", value: "no-store, max-age=0" },
                { key: "Vary", value: "Origin" },
              ],
            },
          ];
        },
      }),
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
};

export default nextConfig;
