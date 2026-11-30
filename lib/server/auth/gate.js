import { NextResponse } from "next/server";
import { authCookies } from "./cookies.js";
import { verifyAccessToken } from "./jwt.js";
import { ADMIN_LOGIN, REFRESH_ENDPOINT } from "./paths.js";

/**
 * proxy.js gate for /admin/*. Optimistic: verifies the access JWT signature only (no DB).
 * The real check (session + user status) happens in the DAL on every page/action.
 *
 *  - /admin/login and non-GET requests (Server Actions) pass through — actions authorize
 *    themselves and the client keep-alive refreshes tokens before they expire.
 *  - GET with a missing/expired access token → refresh endpoint, which rotates the refresh
 *    token and comes back, or sends the visitor to the login page.
 */
const HEADERS = {
    "X-Robots-Tag": "noindex, nofollow",
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
};

function withHeaders(response) {
    for (const [k, v] of Object.entries(HEADERS)) response.headers.set(k, v);
    return response;
}

export async function adminGate(request) {
    const { pathname, search } = request.nextUrl;
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (pathname === ADMIN_LOGIN || !isRead) return withHeaders(NextResponse.next());

    const token = request.cookies.get(authCookies().access.name)?.value;
    if (token && (await verifyAccessToken(token))) return withHeaders(NextResponse.next());

    const url = request.nextUrl.clone();
    url.pathname = REFRESH_ENDPOINT;
    url.search = "";
    url.searchParams.set("next", pathname + search);
    return withHeaders(NextResponse.redirect(url, 307));
}
