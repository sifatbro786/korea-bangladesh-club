import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { authCookies, clearAuthCookies, setAuthCookies } from "@/lib/server/auth/cookies";
import { ADMIN_HOME, ADMIN_LOGIN, safeAdminPath } from "@/lib/server/auth/paths";
import { rotateSession } from "@/lib/server/auth/session";
import { metaFromHeaders } from "@/lib/server/request-meta";

/**
 * Refresh-token rotation.
 *  GET  ?next=/admin/...  — used by the proxy gate on page navigations; redirects back or to login.
 *  POST                   — used by the panel's keep-alive; 204 or 401.
 * The refresh cookie is scoped to /api/admin/auth, so only this endpoint ever receives it.
 */

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

async function refresh(request) {
    const meta = metaFromHeaders(request.headers);
    const token = request.cookies.get(authCookies().refresh.name)?.value;
    const result = await rotateSession(token, meta);

    if (result.reason === "reuse") {
        await audit({
            action: "security.refresh_reuse",
            status: "failure",
            target: { type: "user", id: result.userId },
            meta: { note: "A rotated refresh token was replayed; the session was revoked." },
            ...meta,
        });
    }
    return result;
}

export async function GET(request) {
    const next = safeAdminPath(request.nextUrl.searchParams.get("next"));
    const result = await refresh(request);

    if (result.ok) {
        const response = NextResponse.redirect(new URL(next, request.url), { status: 303, headers: NO_STORE });
        setAuthCookies(response.cookies, result);
        return response;
    }

    const login = new URL(ADMIN_LOGIN, request.url);
    if (next !== ADMIN_HOME) login.searchParams.set("next", next);
    const response = NextResponse.redirect(login, { status: 303, headers: NO_STORE });
    clearAuthCookies(response.cookies);
    return response;
}

/** Same-origin check for the POST (cookies are SameSite=Lax, this is defence in depth). */
function isSameOrigin(request) {
    const origin = request.headers.get("origin");
    if (!origin) return false;
    try {
        const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}

export async function POST(request) {
    if (!isSameOrigin(request)) {
        return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
    }
    const result = await refresh(request);
    if (result.ok) {
        const response = new NextResponse(null, { status: 204, headers: NO_STORE });
        setAuthCookies(response.cookies, result);
        return response;
    }
    const response = NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
    clearAuthCookies(response.cookies);
    return response;
}
