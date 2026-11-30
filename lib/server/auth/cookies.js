import { getEnv } from "../env.js";

// Used by proxy.js too — no server-only / mongoose here.

/** Refresh cookie is only ever sent to the auth endpoints, never to pages. */
export const REFRESH_PATH = "/api/admin/auth";

/**
 * Cookie names + options. With Secure cookies the names get browser-enforced prefixes:
 * `__Host-` (Secure, Path=/, no Domain) and `__Secure-`.
 * SameSite=Lax: blocks cross-site POSTs (CSRF) but survives clicking a link to /admin from email.
 */
export function authCookies() {
    const env = getEnv();
    const secure = env.cookieSecure;
    return {
        access: {
            name: secure ? "__Host-kbbcc_at" : "kbbcc_at",
            options: { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: env.AUTH_ACCESS_TOKEN_TTL_MINUTES * 60 },
        },
        refresh: {
            name: secure ? "__Secure-kbbcc_rt" : "kbbcc_rt",
            options: {
                httpOnly: true,
                secure,
                sameSite: "lax",
                path: REFRESH_PATH,
                maxAge: Math.min(env.AUTH_REFRESH_TOKEN_TTL_DAYS, env.AUTH_SESSION_MAX_DAYS) * 86_400,
            },
        },
    };
}

/** Works with `await cookies()` (Server Actions) and `response.cookies` (route handlers). */
export function setAuthCookies(jar, { accessToken, refreshToken }) {
    const { access, refresh } = authCookies();
    jar.set(access.name, accessToken, access.options);
    jar.set(refresh.name, refreshToken, refresh.options);
}

export function clearAuthCookies(jar) {
    const { access, refresh } = authCookies();
    jar.set(access.name, "", { ...access.options, maxAge: 0 });
    jar.set(refresh.name, "", { ...refresh.options, maxAge: 0 });
}
