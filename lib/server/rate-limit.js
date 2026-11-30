import "server-only";
import { connectDb } from "./db";
import { RateLimit } from "./models";

/**
 * Fixed-window rate limit backed by MongoDB (one atomic upsert per call).
 * @param {string} scope  e.g. "login:ip:1.2.3.4"
 * @param {{ limit: number, windowMs: number }} opts
 * @returns {Promise<{ ok: boolean, remaining: number, retryAfterSec: number }>}
 */
export async function consumeRateLimit(scope, { limit, windowMs }) {
    await connectDb();
    const now = Date.now();
    const windowIndex = Math.floor(now / windowMs);
    const windowEnd = (windowIndex + 1) * windowMs;

    const doc = await RateLimit.findOneAndUpdate(
        { key: `${scope}#${windowIndex}` },
        { $inc: { count: 1 }, $setOnInsert: { scope, expiresAt: new Date(windowEnd) } },
        { upsert: true, returnDocument: "after", lean: true },
    );

    return {
        ok: doc.count <= limit,
        remaining: Math.max(0, limit - doc.count),
        retryAfterSec: Math.ceil((windowEnd - now) / 1000),
    };
}

/** Clear every window of a scope (e.g. after a successful sign-in). */
export async function resetRateLimit(scope) {
    await connectDb();
    await RateLimit.deleteMany({ scope });
}
