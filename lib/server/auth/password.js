import bcrypt from "bcryptjs";
import { z } from "zod";

// Plain module (no server-only) so scripts/db-setup.mjs can reuse the same policy + hashing.

const COST = 12;

/**
 * Minimum 8 characters (Sifat, 2026-11-30). bcrypt only reads the first 72 BYTES, so longer
 * passwords are rejected instead of being silently truncated. Brute force is limited by the
 * sign-in rate limit, not by composition rules.
 */
export const passwordSchema = z
    .string()
    .min(8, "Use at least 8 characters.")
    .refine((v) => new TextEncoder().encode(v).length <= 72, "Too long — 72 bytes maximum.");

export const hashPassword = (plain) => bcrypt.hash(plain, COST);

// Compared against when the email is unknown, so a miss costs the same time as a hit.
let dummy;
const dummyHash = async () => (dummy ??= await bcrypt.hash("kbbcc-timing-equaliser", COST));

/** @param {string} plain @param {string | null | undefined} hash */
export async function verifyPassword(plain, hash) {
    if (!hash) {
        await bcrypt.compare(plain, await dummyHash());
        return false;
    }
    return bcrypt.compare(plain, hash);
}
