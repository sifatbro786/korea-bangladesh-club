"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/lib/server/audit";
import { clearAuthCookies } from "@/lib/server/auth/cookies";
import { authorizeAction, getCurrentUser } from "@/lib/server/auth/dal";
import { ADMIN_LOGIN } from "@/lib/server/auth/paths";
import { revokeSession } from "@/lib/server/auth/session";
import { ALL_CONTENT_TAGS } from "@/lib/server/content-store";

/** Sign out this device: revoke the session server-side, then drop both cookies. */
export async function logoutAction() {
    const user = await getCurrentUser();
    if (user) {
        await revokeSession(user.sessionId, "logout");
        await audit({ action: "auth.logout", actor: user, target: { type: "session", id: user.sessionId } });
    }
    clearAuthCookies(await cookies());
    redirect(ADMIN_LOGIN);
}

/**
 * Expire every cached content loader, so the public site re-reads MongoDB on the next visit
 * (after `npm run db:seed-content`, or if anything ever looks out of date).
 */
export async function refreshSiteAction() {
    const user = await authorizeAction("content.publish");
    if (!user || user.mustChangePassword) redirect("/admin/forbidden");
    for (const tag of ALL_CONTENT_TAGS) updateTag(tag);
    await audit({ action: "content.refresh", actor: user, meta: { tags: ALL_CONTENT_TAGS.length } });
    redirect("/admin?refreshed=1");
}
