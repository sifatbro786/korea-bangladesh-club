import { SignJWT, jwtVerify } from "jose";
import { getEnv } from "../env.js";

// Used by proxy.js too — keep this module free of mongoose / server-only.

const ISSUER = "kbbcc";
const AUDIENCE = "kbbcc-admin";
const ALG = "HS256";

let key;
const secretKey = () => (key ??= new TextEncoder().encode(getEnv().AUTH_JWT_SECRET));

/**
 * @param {{ sub: string, sid: string, role: string, tv: number }} claims
 *   sub = user id · sid = session id · tv = user.tokenVersion
 */
export async function signAccessToken({ sub, sid, role, tv }) {
    return new SignJWT({ sid, role, tv })
        .setProtectedHeader({ alg: ALG, typ: "JWT" })
        .setSubject(sub)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(`${getEnv().AUTH_ACCESS_TOKEN_TTL_MINUTES}m`)
        .sign(secretKey());
}

/** @returns {Promise<{ sub: string, sid: string, role: string, tv: number } | null>} */
export async function verifyAccessToken(token) {
    if (typeof token !== "string" || token.length > 2048) return null;
    try {
        const { payload } = await jwtVerify(token, secretKey(), { issuer: ISSUER, audience: AUDIENCE, algorithms: [ALG] });
        if (typeof payload.sub !== "string" || typeof payload.sid !== "string") return null;
        return { sub: payload.sub, sid: payload.sid, role: String(payload.role), tv: Number(payload.tv ?? 0) };
    } catch {
        return null; // expired, bad signature, malformed
    }
}
