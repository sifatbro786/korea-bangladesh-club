/**
 * One-time / every-deploy database setup.
 *   npm run db:setup
 *
 * 1. Creates every index (unique keys + TTL clean-up) — production runs with autoIndex off.
 * 2. Creates the first super admin from ADMIN_SEED_* if no super admin exists yet.
 *
 * Safe to run again: indexes are synced, an existing super admin is never touched.
 */
import mongoose from "mongoose";
import { hashPassword, passwordSchema } from "../lib/server/auth/password.js";
import { AuditLog, ContentDocument, ContentEntry, ContentVersion, Media, RateLimit, Session, Submission, SystemSetting, User } from "../lib/server/models/index.js";

const env = (key, fallback) => {
    const value = process.env[key]?.trim();
    return value ? value : fallback;
};

function fail(message) {
    console.error(`\n✗ ${message}\n`);
    process.exit(1);
}

const uri = env("MONGODB_URI") ?? fail("MONGODB_URI is not set in .env");
const dbName = env("MONGODB_DB_NAME", "kbbcc");

try {
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
} catch (error) {
    fail(`Could not connect to MongoDB (${dbName}): ${error.message}`);
}
console.log(`Connected to "${dbName}".`);

for (const model of [User, Session, AuditLog, RateLimit, Media, ContentDocument, ContentEntry, ContentVersion, Submission, SystemSetting]) {
    await model.syncIndexes();
    console.log(`  ✓ indexes · ${model.collection.collectionName}`);
}

const existing = await User.countDocuments({ role: "super_admin" });
if (existing) {
    console.log(`  · super admin already exists (${existing}) — seed skipped`);
} else {
    const email = env("ADMIN_SEED_EMAIL")?.toLowerCase() ?? fail("Set ADMIN_SEED_EMAIL in .env to create the first super admin");
    const password = env("ADMIN_SEED_PASSWORD") ?? fail("Set ADMIN_SEED_PASSWORD in .env to create the first super admin");
    const check = passwordSchema.safeParse(password);
    if (!check.success) fail(`ADMIN_SEED_PASSWORD: ${check.error.issues[0].message}`);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("ADMIN_SEED_EMAIL is not a valid email address");

    const user = await User.create({
        name: env("ADMIN_SEED_NAME", "Super Admin"),
        email,
        passwordHash: await hashPassword(password),
        role: "super_admin",
    });
    const retentionDays = Number(env("AUDIT_LOG_RETENTION_DAYS", "365")) || 365;
    await AuditLog.create({
        action: "user.create",
        actor: { name: "System (db:setup)" },
        target: { type: "user", id: String(user._id), label: email },
        meta: { role: "super_admin", via: "db:setup" },
        expireAt: new Date(Date.now() + retentionDays * 86_400_000),
    });
    console.log(`  ✓ super admin created · ${email}`);
    console.log("    Sign in at /admin/login.");
    console.log("    Now remove ADMIN_SEED_PASSWORD from .env.");
}

await mongoose.disconnect();
console.log("Done.");
