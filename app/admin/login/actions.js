"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, toActor } from "@/lib/server/audit";
import { setAuthCookies } from "@/lib/server/auth/cookies";
import { verifyPassword } from "@/lib/server/auth/password";
import { safeAdminPath } from "@/lib/server/auth/paths";
import { createSession } from "@/lib/server/auth/session";
import { connectDb } from "@/lib/server/db";
import { getEnv } from "@/lib/server/env";
import { User } from "@/lib/server/models";
import { consumeRateLimit, resetRateLimit } from "@/lib/server/rate-limit";
import { getRequestMeta } from "@/lib/server/request-meta";

const IP_LIMIT = 30; // per lockout window, all emails together

const schema = z.object({
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    password: z.string().min(1).max(200),
    next: z.string().max(500).optional(),
});

const INVALID = "Email or password is incorrect.";

/**
 * Sign in. Same message + same timing for unknown email, wrong password and disabled account
 * (no account enumeration). Limits: AUTH_MAX_LOGIN_ATTEMPTS per email and 30 per IP per window.
 * @returns {Promise<{ error: string, email?: string }>} only on failure — success redirects
 */
export async function loginAction(_prev, formData) {
    const parsed = schema.safeParse({
        email: formData.get("email"),
        password: formData.get("password"),
        next: formData.get("next") || undefined,
    });
    const typedEmail = String(formData.get("email") ?? "").slice(0, 254);
    if (!parsed.success) return { error: "Enter your email address and password.", email: typedEmail };

    const { email, password, next } = parsed.data;
    try {
        const failure = await attemptLogin(email, password);
        if (failure) return { ...failure, email };
    } catch (error) {
        console.error("[auth] sign-in failed unexpectedly", error);
        return { error: "Sign-in is unavailable right now. Please try again in a minute.", email };
    }
    redirect(safeAdminPath(next)); // outside try: redirect() works by throwing
}

/** @returns {Promise<{ error: string } | null>} null = signed in (cookies set) */
async function attemptLogin(email, password) {
    const env = getEnv();
    const meta = await getRequestMeta();
    const windowMs = env.AUTH_LOCKOUT_MINUTES * 60_000;
    const emailScope = `login:email:${email}`;

    const [byIp, byEmail] = await Promise.all([
        consumeRateLimit(`login:ip:${meta.ip}`, { limit: IP_LIMIT, windowMs }),
        consumeRateLimit(emailScope, { limit: env.AUTH_MAX_LOGIN_ATTEMPTS, windowMs }),
    ]);
    if (!byIp.ok || !byEmail.ok) {
        const minutes = Math.ceil(Math.max(byIp.ok ? 0 : byIp.retryAfterSec, byEmail.ok ? 0 : byEmail.retryAfterSec) / 60);
        await audit({ action: "auth.login", status: "failure", target: { type: "user", label: email }, meta: { reason: "rate_limited" }, ...meta });
        return { error: `Too many sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
    }

    await connectDb();
    const user = await User.findOne({ email }).select("+passwordHash");
    const passwordOk = await verifyPassword(password, user?.passwordHash);

    if (!user || !passwordOk || user.status !== "active") {
        if (user) await User.updateOne({ _id: user._id }, { $inc: { failedLoginCount: 1 } });
        const reason = !user ? "unknown_email" : !passwordOk ? "bad_password" : "disabled";
        await audit({
            action: "auth.login",
            status: "failure",
            actor: user ? toActor(user) : null,
            target: { type: "user", id: user ? String(user._id) : undefined, label: email },
            meta: { reason },
            ...meta,
        });
        return { error: INVALID };
    }

    const [{ session, accessToken, refreshToken }] = await Promise.all([
        createSession(user, meta),
        User.updateOne({ _id: user._id }, { $set: { failedLoginCount: 0, lastLoginAt: new Date(), lastLoginIp: meta.ip } }),
        resetRateLimit(emailScope),
    ]);
    setAuthCookies(await cookies(), { accessToken, refreshToken });
    await audit({ action: "auth.login", actor: toActor(user), target: { type: "session", id: String(session._id) }, ...meta });
    return null;
}
