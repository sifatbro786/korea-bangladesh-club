import "server-only";
import { headers } from "next/headers";
import { getEnv } from "./env";

/**
 * Client IP + user agent for audit logs and rate limits.
 * Forwarded headers are trusted only when TRUST_PROXY=true (behind nginx etc.); otherwise
 * anyone could spoof X-Forwarded-For to dodge per-IP limits.
 * @param {Headers} h
 */
export function metaFromHeaders(h) {
    let ip = "local";
    if (getEnv().trustProxy) {
        const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
        ip = forwarded || h.get("x-real-ip")?.trim() || "unknown";
    }
    return {
        ip: ip.slice(0, 64),
        userAgent: (h.get("user-agent") ?? "").slice(0, 300) || null,
    };
}

/** Server Components / Server Actions. Route handlers: `metaFromHeaders(request.headers)`. */
export async function getRequestMeta() {
    return metaFromHeaders(await headers());
}

/**
 * Same-origin check for cookie-authenticated POST route handlers (CSRF defence in depth on top
 * of SameSite=Lax cookies). Server Actions get this from Next itself.
 * @param {Headers} h
 */
export function isSameOrigin(h) {
    const origin = h.get("origin");
    if (!origin) return false;
    try {
        const host = h.get("x-forwarded-host") ?? h.get("host");
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}
