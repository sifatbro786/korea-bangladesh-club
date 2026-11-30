import { z } from "zod";

/**
 * Server environment, validated once with zod.
 * No `server-only` import on purpose: proxy.js (gate + JWT) also reads it, and `server-only`
 * is only resolvable under the react-server condition. Never import this from client code.
 *
 * Empty strings in .env count as "not set", so defaults apply.
 */

const bool = z
    .enum(["true", "false", "1", "0"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true" || v === "1"));

const posInt = (fallback) => z.coerce.number().int().min(1).default(fallback);

const base = z.object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    SITE_URL: z.url().default("http://localhost:3000"),

    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
    MONGODB_DB_NAME: z.string().min(1).default("kbbcc"),

    AUTH_JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
    AUTH_ACCESS_TOKEN_TTL_MINUTES: posInt(15),
    AUTH_REFRESH_TOKEN_TTL_DAYS: posInt(7),
    AUTH_SESSION_MAX_DAYS: posInt(30),
    AUTH_COOKIE_SECURE: bool,
    AUTH_MAX_LOGIN_ATTEMPTS: posInt(5),
    AUTH_LOCKOUT_MINUTES: posInt(15),
    TRUST_PROXY: bool,

    AUDIT_LOG_RETENTION_DAYS: posInt(365),
});

const schema = base
    .superRefine((env, ctx) => {
        if (env.NODE_ENV === "production" && env.AUTH_JWT_SECRET.startsWith("change-me")) {
            ctx.addIssue({ code: "custom", path: ["AUTH_JWT_SECRET"], message: "still the placeholder value — generate a real secret" });
        }
    })
    .transform((env) => ({
        ...env,
        cookieSecure: env.AUTH_COOKIE_SECURE ?? env.NODE_ENV === "production",
        trustProxy: env.TRUST_PROXY ?? false,
    }));

let cached;

/** Validated env (memoised). Throws a readable error listing every bad/missing variable. */
export function getEnv() {
    if (cached) return cached;
    const input = Object.fromEntries(
        Object.keys(base.shape).map((key) => {
            const value = process.env[key];
            return [key, value === "" ? undefined : value];
        }),
    );
    const result = schema.safeParse(input);
    if (!result.success) {
        throw new Error(`[env] Invalid server environment — check .env:\n${z.prettifyError(result.error)}`);
    }
    cached = result.data;
    return cached;
}
