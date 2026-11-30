// Shared by proxy.js, route handlers and actions — no server-only here.

export const ADMIN_HOME = "/admin";
export const ADMIN_LOGIN = "/admin/login";
export const ADMIN_ACCOUNT = "/admin/account";
export const REFRESH_ENDPOINT = "/api/admin/auth/refresh";

/**
 * Post-login redirect target. Only same-site /admin paths are allowed (no open redirects:
 * "//evil.com", "/admin@evil", backslashes, the login page itself).
 * @param {unknown} next
 */
export function safeAdminPath(next) {
    if (typeof next !== "string" || next.length > 500) return ADMIN_HOME;
    if (!/^\/admin(?:[/?#]|$)/.test(next) || next.includes("\\") || next.includes("//")) return ADMIN_HOME;
    if (next === ADMIN_LOGIN || next.startsWith(`${ADMIN_LOGIN}?`) || next.startsWith(`${ADMIN_LOGIN}/`)) return ADMIN_HOME;
    return next;
}
