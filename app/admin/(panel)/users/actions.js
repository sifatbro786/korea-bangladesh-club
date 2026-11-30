"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/server/audit";
import { authorizeAction } from "@/lib/server/auth/dal";
import { ROLES } from "@/lib/server/auth/roles";
import { UserRuleError, createUser, resetUserPassword, revokeAllSessions, revokeOneSession, updateUserAccess } from "@/lib/server/users";

const fail = (error) => (error instanceof UserRuleError ? { error: error.message } : (console.error("[users]", error), { error: "Something went wrong on the server." }));

async function staff() {
    const user = await authorizeAction("users.manage");
    return user && !user.mustChangePassword ? user : null;
}

const newUserSchema = z.object({
    name: z.string().trim().min(2, "Enter the person's name.").max(120),
    email: z.email("Enter a valid email address.").trim().toLowerCase().max(254),
    role: z.enum(ROLES, { error: "Choose a role." }),
});

/** @returns {Promise<{ ok?: true, password?: string, userId?: string, email?: string, error?: string, fieldErrors?: object }>} */
export async function createUserAction(_prev, formData) {
    const actor = await staff();
    if (!actor) return { error: "Your role can't manage users." };
    const parsed = newUserSchema.safeParse({ name: formData.get("name"), email: formData.get("email"), role: formData.get("role") });
    if (!parsed.success) {
        const fieldErrors = {};
        for (const i of parsed.error.issues) fieldErrors[i.path[0]] ??= i.message;
        return { fieldErrors };
    }
    try {
        const { user, password } = await createUser(parsed.data, actor);
        await audit({ action: "user.create", actor, target: { type: "user", id: user.id, label: user.email }, meta: { role: user.role } });
        return { ok: true, password, userId: user.id, email: user.email };
    } catch (error) {
        return fail(error);
    }
}

export async function accessAction(_prev, formData) {
    const actor = await staff();
    if (!actor) return { error: "Your role can't manage users." };
    const id = String(formData.get("id") ?? "");
    try {
        const res = await updateUserAccess(id, { role: String(formData.get("role")), status: String(formData.get("status")) }, actor);
        if (!res.changed) return { ok: true, message: "Nothing changed." };
        await audit({ action: "user.access", actor, target: { type: "user", id }, changes: { before: res.before, after: res.after }, meta: { sessionsRevoked: res.revoked } });
        refresh();
        return { ok: true, message: `Saved. ${res.revoked ? `${res.revoked} active session${res.revoked === 1 ? " was" : "s were"} signed out.` : ""}` };
    } catch (error) {
        return fail(error);
    }
}

export async function resetPasswordAction(_prev, formData) {
    const actor = await staff();
    if (!actor) return { error: "Your role can't manage users." };
    const id = String(formData.get("id") ?? "");
    try {
        const { password, email } = await resetUserPassword(id, actor);
        await audit({ action: "user.password_reset", actor, target: { type: "user", id, label: email } });
        refresh();
        return { ok: true, password };
    } catch (error) {
        return fail(error);
    }
}

/** Revoke one session (`session` set) or all of a user's sessions. Own sessions allowed for everyone. */
export async function sessionAction(_prev, formData) {
    const userId = String(formData.get("userId") ?? "");
    const sessionId = String(formData.get("session") ?? "");
    const actor = await authorizeAction();
    if (!actor) return { error: "Your session has ended." };
    if (userId !== actor.id && !(await staff())) return { error: "Your role can't manage users." };
    try {
        if (sessionId) await revokeOneSession(userId, sessionId, actor);
        else await revokeAllSessions(userId, actor);
        await audit({ action: "user.sessions_revoke", actor, target: { type: "user", id: userId }, meta: { session: sessionId || "all" } });
        refresh();
        return { ok: true, message: sessionId ? "Signed out that device." : "Signed out everywhere else." };
    } catch (error) {
        return fail(error);
    }
}
