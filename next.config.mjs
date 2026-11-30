import { UNSPLASH_HOST, UNSPLASH_QUERY } from "./lib/unsplash.config.mjs";

const isProd = process.env.NODE_ENV === "production";
const https = (process.env.SITE_URL ?? "").startsWith("https://");

/**
 * Content-Security-Policy (production only — dev needs eval for fast refresh).
 * Pages are statically prerendered, so per-request nonces aren't possible: inline scripts
 * (Next's bootstrap + the loader head script) need 'unsafe-inline'. Everything else is locked to
 * this origin; Unsplash/Pexels photos arrive through /_next/image, Google Maps only in an iframe.
 */
const CSP = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src https://www.google.com https://maps.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
].join("; ");

const SECURITY_HEADERS = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
    ...(isProd ? [{ key: "Content-Security-Policy", value: CSP }] : []),
    // Only when served over https (SITE_URL); a year, no preload until the domain is final.
    ...(isProd && https ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
    /* config options here */
    cacheComponents: true,
    poweredByHeader: false,
    async headers() {
        return [{ source: "/:path*", headers: SECURITY_HEADERS }];
    },
    partialPrefetching: true,
    reactCompiler: true,
    experimental: {
        // Root layout is app/[locale] → unmatched URLs need app/global-not-found.js (documented for this case).
        globalNotFound: true,
    },
    images: {
        formats: ["image/avif", "image/webp"],
        // Required since Next 16 — only these qualities can be requested.
        qualities: [60, 75],
        // 31 days; local images are content-addressed by filename, admin uploads get new names.
        minimumCacheTTL: 2678400,
        // /images = files in /public · /media = admin uploads (app/media/[name]/route.js, MEDIA_DIR)
        localPatterns: [
            { pathname: "/images/**", search: "" },
            { pathname: "/media/**", search: "" },
        ],
        remotePatterns: [
            // Exact query only — see lib/unsplash.config.mjs. `new URL(".../**")` would forbid any query.
            { protocol: "https", hostname: UNSPLASH_HOST, port: "", pathname: "/**", search: UNSPLASH_QUERY },
        ],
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
