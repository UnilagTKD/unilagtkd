import type { NextConfig } from "next";

// Fallback policy for assets/redirects. Page responses receive a strict,
// request-specific script nonce from proxy.ts instead of unsafe-inline.
// Gallery/insights image URLs are entered by the General Secretary, and
// the membership form's passport photo is a base64 data: URI - so img-src has
// to stay broad. Everything else is locked to what the app actually embeds:
// the YouTube Poomsae player and the Google Maps embed on the contact page.
// Turbopack/React dev mode reconstructs stack traces with eval(), so
// 'unsafe-eval' is added in development only - production never needs it.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data:",
  "font-src 'self' data:",
  "connect-src 'self' https://challenges.cloudflare.com",
  "frame-src https://www.youtube.com https://www.google.com https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  logging: { serverFunctions: false },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: {
    formats: ["image/webp"],
    minimumCacheTTL: 3600,
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "fastly.picsum.photos" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  // The report card route reads the blank form from disk at run time.
  outputFileTracingIncludes: { "/dashboard/grading/report-card/*": ["./assets/report-card-template.pdf"] },
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
        ],
      },
    ];
  },
};

export default nextConfig;
