import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { connectDb } from "../db";
import { getEnv } from "../env";
import { Session, User } from "../models";
import { signAccessToken } from "./jwt";

const DAY = 86_400_000;
/** Two tabs refreshing at the same moment: the loser presents the just-rotated token. Not theft. */
const REUSE_GRACE_MS = 30_000;

const newRefreshToken = () => randomBytes(32).toString("base64url");
const hashToken = (token) => createHash("sha256").update(token).digest("hex");

async function issueTokens(user, session, refreshToken) {
    const accessToken = await signAccessToken({
        sub: String(user._id),
        sid: String(session._id),
        role: user.role,
        tv: user.tokenVersion ?? 0,
    });
    return { accessToken, refreshToken };
}

/**
 * New device session after a successful sign-in.
 * @param {import("mongoose").Document & { _id: unknown, role: string, tokenVersion?: number }} user
 * @param {{ ip: string, userAgent: string | null }} meta
 */
export async function createSession(user, { ip, userAgent }) {
    await connectDb();
    const env = getEnv();
    const now = Date.now();
    const refreshToken = newRefreshToken();
    const absoluteExpiresAt = new Date(now + env.AUTH_SESSION_MAX_DAYS * DAY);

    const session = await Session.create({
        user: user._id,
        refreshHash: hashToken(refreshToken),
        ip,
        userAgent,
        lastUsedAt: new Date(now),
        absoluteExpiresAt,
        expiresAt: new Date(Math.min(now + env.AUTH_REFRESH_TOKEN_TTL_DAYS * DAY, absoluteExpiresAt.getTime())),
    });

    return { session, ...(await issueTokens(user, session, refreshToken)) };
}

/**
 * Exchange a refresh token for a new access + refresh pair (rotation).
 * A token that was already rotated away (outside the grace window) means it was copied:
 * the session is revoked and `reason: "reuse"` is returned so the caller can audit it.
 *
 * @returns {Promise<
 *   | { ok: true, user: any, session: any, accessToken: string, refreshToken: string }
 *   | { ok: false, reason: "missing" | "unknown" | "stale" | "expired" | "user_inactive" | "reuse", userId?: string }
 * >}
 */
export async function rotateSession(refreshToken, { ip, userAgent }) {
    if (typeof refreshToken !== "string" || refreshToken.length < 20 || refreshToken.length > 200) {
        return { ok: false, reason: "missing" };
    }
    await connectDb();
    const env = getEnv();
    const hash = hashToken(refreshToken);
    const now = new Date();

    const current = await Session.findOne({ refreshHash: hash });
    if (!current) {
        const replayed = await Session.findOne({ prevRefreshHash: hash });
        if (!replayed) return { ok: false, reason: "unknown" };
        if (replayed.revokedAt || now - replayed.rotatedAt < REUSE_GRACE_MS) return { ok: false, reason: "stale" };
        await Session.updateOne({ _id: replayed._id }, { $set: { revokedAt: now, revokedReason: "refresh_reuse" } });
        return { ok: false, reason: "reuse", userId: String(replayed.user) };
    }

    if (current.revokedAt || current.expiresAt <= now) return { ok: false, reason: "expired" };

    const user = await User.findById(current.user);
    if (!user || user.status !== "active") {
        await revokeSession(current._id, "user_inactive");
        return { ok: false, reason: "user_inactive" };
    }

    const nextToken = newRefreshToken();
    const expiresAt = new Date(Math.min(now.getTime() + env.AUTH_REFRESH_TOKEN_TTL_DAYS * DAY, current.absoluteExpiresAt.getTime()));

    // Conditional on the old hash: if two requests race, only one rotation wins.
    const session = await Session.findOneAndUpdate(
        { _id: current._id, refreshHash: hash, revokedAt: null },
        { $set: { refreshHash: hashToken(nextToken), prevRefreshHash: hash, rotatedAt: now, lastUsedAt: now, ip, userAgent, expiresAt } },
        { returnDocument: "after" },
    );
    if (!session) return { ok: false, reason: "stale" };

    return { ok: true, user, session, ...(await issueTokens(user, session, nextToken)) };
}

export async function revokeSession(sessionId, reason) {
    await connectDb();
    await Session.updateOne({ _id: sessionId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: reason } });
}

/** Sign a user out everywhere except (optionally) the current session. */
export async function revokeUserSessions(userId, reason, { except } = {}) {
    await connectDb();
    const filter = { user: userId, revokedAt: null, ...(except ? { _id: { $ne: except } } : {}) };
    const { modifiedCount } = await Session.updateMany(filter, { $set: { revokedAt: new Date(), revokedReason: reason } });
    return modifiedCount;
}
