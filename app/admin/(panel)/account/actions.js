"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/server/audit";
import { authorizeAction } from "@/lib/server/auth/dal";
import { hashPassword, passwordSchema, verifyPassword } from "@/lib/server/auth/password";
import { revokeUserSessions } from "@/lib/server/auth/session";
import { connectDb } from "@/lib/server/db";
import { User } from "@/lib/server/models";
import { consumeRateLimit } from "@/lib/server/rate-limit";

const schema = z
    .object({
        current: z.string().min(1, "Enter your current password.").max(200),
        password: passwordSchema,
        confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The two passwords don't match." })
    .refine((v) => v.password !== v.current, { path: ["password"], message: "Choose a password you haven't used here." });

/**
 * Change own password. Signs out every OTHER device; this one stays signed in.
 * @returns {Promise<{ ok?: true, message?: string, error?: string, fieldErrors?: Record<string, string> }>}
 */
export async function changePasswordAction(_prev, formData) {
    const user = await authorizeAction();
    if (!user) return { error: "Your session has ended. Sign in again." };

    const limit = await consumeRateLimit(`pwchange:${user.id}`, { limit: 10, windowMs: 15 * 60_000 });
    if (!limit.ok) return { error: "Too many attempts. Try again in a few minutes." };

    const parsed = schema.safeParse(Object.fromEntries(["current", "password", "confirm"].map((k) => [k, String(formData.get(k) ?? "")])));
    if (!parsed.success) {
        const fieldErrors = {};
        for (const issue of parsed.error.issues) fieldErrors[issue.path[0]] ??= issue.message;
        return { fieldErrors };
    }

    await connectDb();
    const doc = await User.findById(user.id).select("+passwordHash");
    if (!doc || !(await verifyPassword(parsed.data.current, doc.passwordHash))) {
        await audit({ action: "user.password_change", status: "failure", actor: user, target: { type: "user", id: user.id, label: user.email }, meta: { reason: "bad_current_password" } });
        return { fieldErrors: { current: "That isn't your current password." } };
    }

    doc.passwordHash = await hashPassword(parsed.data.password);
    doc.passwordChangedAt = new Date();
    doc.mustChangePassword = false;
    await doc.save();
    const signedOut = await revokeUserSessions(user.id, "password_change", { except: user.sessionId });

    await audit({ action: "user.password_change", actor: user, target: { type: "user", id: user.id, label: user.email }, meta: { otherSessionsRevoked: signedOut } });
    refresh(); // re-render the shell so the "set your password" banner disappears
    return {
        ok: true,
        message: signedOut ? `Password changed. ${signedOut} other device${signedOut === 1 ? " was" : "s were"} signed out.` : "Password changed.",
    };
}
