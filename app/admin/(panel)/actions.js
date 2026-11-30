"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/lib/server/audit";
import { clearAuthCookies } from "@/lib/server/auth/cookies";
import { getCurrentUser } from "@/lib/server/auth/dal";
import { ADMIN_LOGIN } from "@/lib/server/auth/paths";
import { revokeSession } from "@/lib/server/auth/session";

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
