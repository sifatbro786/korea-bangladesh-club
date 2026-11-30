import "server-only";
import { cache } from "react";
import mongoose from "mongoose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectDb } from "../db";
import { Session, User } from "../models";
import { authCookies } from "./cookies";
import { verifyAccessToken } from "./jwt";
import { ADMIN_ACCOUNT, ADMIN_LOGIN } from "./paths";
import { can } from "./roles";

/**
 * Data Access Layer — the ONLY place that turns the request's cookie into a user.
 * The proxy only checks the JWT signature (fast, optimistic); this also checks MongoDB, so a
 * revoked session, disabled account or role change takes effect on the very next request.
 *
 * @typedef {{ id: string, name: string, email: string, role: string, sessionId: string, mustChangePassword: boolean }} AdminUser
 */

/** @returns {Promise<AdminUser | null>} memoised per request */
export const getCurrentUser = cache(async () => {
    const token = (await cookies()).get(authCookies().access.name)?.value;
    if (!token) return null;

    const claims = await verifyAccessToken(token);
    if (!claims || !mongoose.isValidObjectId(claims.sub) || !mongoose.isValidObjectId(claims.sid)) return null;

    await connectDb();
    const [session, user] = await Promise.all([
        Session.exists({ _id: claims.sid, user: claims.sub, revokedAt: null, expiresAt: { $gt: new Date() } }),
        User.findById(claims.sub, { name: 1, email: 1, role: 1, status: 1, tokenVersion: 1, mustChangePassword: 1 }).lean(),
    ]);
    if (!session || !user || user.status !== "active" || (user.tokenVersion ?? 0) !== claims.tv) return null;

    return {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        sessionId: claims.sid,
        mustChangePassword: Boolean(user.mustChangePassword),
    };
});

/**
 * Pages: signed-in user or redirect to the login page.
 * Users who must change their password are sent to /admin/account first.
 * @param {{ allowPasswordChange?: boolean }} [opts]
 */
export async function requireUser({ allowPasswordChange = false } = {}) {
    const user = await getCurrentUser();
    if (!user) redirect(ADMIN_LOGIN);
    if (user.mustChangePassword && !allowPasswordChange) redirect(`${ADMIN_ACCOUNT}?setup=1`);
    return user;
}

/** Pages: user with `permission`, else the "no access" page. */
export async function requirePermission(permission) {
    const user = await requireUser();
    if (!can(user.role, permission)) redirect("/admin/forbidden");
    return user;
}

/**
 * Server Actions: never redirect from deep inside an action's logic — return null and let
 * the action answer with an error state.
 * @returns {Promise<AdminUser | null>}
 */
export async function authorizeAction(permission) {
    const user = await getCurrentUser();
    if (!user) return null;
    if (permission && !can(user.role, permission)) return null;
    return user;
}
