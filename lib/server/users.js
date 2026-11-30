import "server-only";
import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import { hashPassword } from "./auth/password";
import { ROLES } from "./auth/roles";
import { revokeSession, revokeUserSessions } from "./auth/session";
import { connectDb } from "./db";
import { Session, User } from "./models";

/**
 * User management (Phase 2.5). Rules enforced here, not just in the UI:
 *   - only a super admin can create, edit or reset a super admin (admins can't touch them);
 *   - nobody changes their own role or status (use My account for your own password);
 *   - the last active super admin can't be demoted or disabled;
 *   - role change / disable / reset bumps tokenVersion and revokes every session, so it takes
 *     effect on the user's very next request.
 */

export class UserRuleError extends Error {}

const toAdmin = (u) => ({
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    mustChangePassword: Boolean(u.mustChangePassword),
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    lastLoginIp: u.lastLoginIp ?? null,
    createdAt: u.createdAt?.toISOString() ?? null,
});

/** 16 chars from an unambiguous alphabet, grouped for reading aloud: "k7Hq-M2pX-…". */
export function temporaryPassword() {
    const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const chars = Array.from({ length: 16 }, () => alphabet[randomInt(alphabet.length)]);
    return chars.join("").match(/.{4}/g).join("-");
}

export async function listUsers() {
    await connectDb();
    const rows = await User.find({}).sort({ status: 1, role: 1, name: 1 }).lean();
    return rows.map(toAdmin);
}

export async function getUser(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    await connectDb();
    const row = await User.findById(id).lean();
    return row ? toAdmin(row) : null;
}

export async function listUserSessions(userId) {
    await connectDb();
    const rows = await Session.find({ user: userId, revokedAt: null, expiresAt: { $gt: new Date() } }).sort({ lastUsedAt: -1 }).lean();
    return rows.map((s) => ({
        id: String(s._id),
        ip: s.ip,
        userAgent: s.userAgent,
        createdAt: s.createdAt?.toISOString() ?? null,
        lastUsedAt: s.lastUsedAt?.toISOString() ?? null,
    }));
}

/** May `actor` manage `target` at all? */
function assertCanManage(actor, target) {
    if (target.role === "super_admin" && actor.role !== "super_admin") throw new UserRuleError("Only a super admin can change a super admin.");
}

async function assertNotLastSuperAdmin(target) {
    if (target.role !== "super_admin" || target.status !== "active") return;
    const others = await User.countDocuments({ role: "super_admin", status: "active", _id: { $ne: target._id } });
    if (!others) throw new UserRuleError("This is the last active super admin — make someone else super admin first.");
}

/** @returns {Promise<{ user: object, password: string }>} the temporary password is shown ONCE */
export async function createUser({ name, email, role }, actor) {
    if (!ROLES.includes(role)) throw new UserRuleError("Unknown role.");
    if (role === "super_admin" && actor.role !== "super_admin") throw new UserRuleError("Only a super admin can create a super admin.");
    await connectDb();
    if (await User.exists({ email: email.toLowerCase() })) throw new UserRuleError("An account with this email already exists.");
    const password = temporaryPassword();
    const doc = await User.create({ name, email, role, passwordHash: await hashPassword(password), mustChangePassword: true, createdBy: actor.id });
    return { user: toAdmin(doc.toObject()), password };
}

/** Role and/or status change. */
export async function updateUserAccess(id, { role, status }, actor) {
    if (id === actor.id) throw new UserRuleError("You can't change your own role or status.");
    await connectDb();
    const target = await User.findById(id).lean();
    if (!target) throw new UserRuleError("This user no longer exists.");
    assertCanManage(actor, target);
    if (role === "super_admin" && actor.role !== "super_admin") throw new UserRuleError("Only a super admin can make someone super admin.");
    if (!ROLES.includes(role) || !["active", "disabled"].includes(status)) throw new UserRuleError("Unknown role or status.");
    if (role !== target.role || status !== target.status) {
        if ((target.role === "super_admin" && role !== "super_admin") || status === "disabled") await assertNotLastSuperAdmin(target);
    } else return { changed: false };

    await User.updateOne({ _id: id }, { $set: { role, status }, $inc: { tokenVersion: 1 } });
    const revoked = await revokeUserSessions(id, status === "disabled" ? "user_inactive" : "admin");
    return { changed: true, before: { role: target.role, status: target.status }, after: { role, status }, revoked };
}

/** New temporary password; the user must choose their own at next sign-in. */
export async function resetUserPassword(id, actor) {
    if (id === actor.id) throw new UserRuleError("Use My account to change your own password.");
    await connectDb();
    const target = await User.findById(id).lean();
    if (!target) throw new UserRuleError("This user no longer exists.");
    assertCanManage(actor, target);
    const password = temporaryPassword();
    await User.updateOne(
        { _id: id },
        { $set: { passwordHash: await hashPassword(password), mustChangePassword: true, passwordChangedAt: new Date(), failedLoginCount: 0 }, $inc: { tokenVersion: 1 } },
    );
    await revokeUserSessions(id, "admin");
    return { password, email: target.email };
}

export async function revokeOneSession(userId, sessionId, actor) {
    if (!mongoose.isValidObjectId(sessionId)) throw new UserRuleError("Unknown session.");
    await connectDb();
    const target = await User.findById(userId, { role: 1 }).lean();
    if (!target) throw new UserRuleError("This user no longer exists.");
    if (userId !== actor.id) assertCanManage(actor, target);
    const session = await Session.exists({ _id: sessionId, user: userId });
    if (!session) throw new UserRuleError("That session has already ended.");
    await revokeSession(sessionId, "admin");
}

export async function revokeAllSessions(userId, actor) {
    await connectDb();
    const target = await User.findById(userId, { role: 1 }).lean();
    if (!target) throw new UserRuleError("This user no longer exists.");
    if (userId !== actor.id) assertCanManage(actor, target);
    return revokeUserSessions(userId, "admin", userId === actor.id ? { except: actor.sessionId } : {});
}
