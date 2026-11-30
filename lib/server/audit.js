import "server-only";
import { connectDb } from "./db";
import { getEnv } from "./env";
import { AuditLog } from "./models";
import { getRequestMeta } from "./request-meta";

/**
 * @typedef {{ id: string, email: string, name?: string, role: string } | null} Actor
 */

/**
 * Write one audit entry. Never throws — an audit failure must not break the user action,
 * but it is logged to the server console.
 *
 * @param {{
 *   action: string,
 *   actor?: Actor,
 *   status?: "success" | "failure",
 *   target?: { type?: string, id?: string, label?: string },
 *   meta?: Record<string, unknown>,
 *   changes?: { before?: unknown, after?: unknown },
 *   ip?: string, userAgent?: string | null,   // pass these from route handlers (no headers() there)
 * }} entry
 */
export async function audit(entry) {
    try {
        const { action, actor = null, status = "success", target, meta, changes } = entry;
        const requestMeta = entry.ip !== undefined ? { ip: entry.ip, userAgent: entry.userAgent ?? null } : await getRequestMeta();
        await connectDb();
        await AuditLog.create({
            action,
            status,
            actor: actor ? { id: actor.id, email: actor.email, name: actor.name ?? null, role: actor.role } : undefined,
            target,
            meta,
            changes,
            ...requestMeta,
            expireAt: new Date(Date.now() + getEnv().AUDIT_LOG_RETENTION_DAYS * 86_400_000),
        });
    } catch (error) {
        console.error("[audit] failed to write entry", entry.action, error);
    }
}

/** Mongoose user doc → actor snapshot. */
export const toActor = (user) => ({ id: String(user._id ?? user.id), email: user.email, name: user.name, role: user.role });

/**
 * Latest entries, newest first, as plain objects.
 * @param {{ actorId?: string, limit?: number }} [filter]
 */
export async function listAudit({ actorId, limit = 10 } = {}) {
    await connectDb();
    const query = actorId ? { "actor.id": actorId } : {};
    const rows = await AuditLog.find(query).sort({ createdAt: -1 }).limit(Math.min(limit, 100)).lean();
    return rows.map((r) => ({
        id: String(r._id),
        action: r.action,
        status: r.status,
        actor: r.actor?.email || r.actor?.name ? { name: r.actor.name, email: r.actor.email, role: r.actor.role } : null,
        target: r.target ?? null,
        ip: r.ip,
        meta: r.meta ?? null,
        createdAt: r.createdAt.toISOString(),
    }));
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Audit log viewer (Phase 2.5): filtered + paged, newest first, with `changes`.
 * @param {{ action?: string, status?: string, actor?: string, target?: string, from?: string, to?: string, page?: number, perPage?: number }} f
 */
export async function searchAudit({ action, status, actor, target, from, to, page = 1, perPage = 50 } = {}) {
    await connectDb();
    const q = {};
    if (action) q.action = new RegExp(`^${escapeRegex(action)}`);
    if (status === "success" || status === "failure") q.status = status;
    if (actor) q.$or = [{ "actor.email": new RegExp(escapeRegex(actor), "i") }, { "actor.name": new RegExp(escapeRegex(actor), "i") }];
    if (target) q["target.id"] = target;
    const range = {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(from ?? "")) range.$gte = new Date(`${from}T00:00:00+06:00`);
    if (/^\d{4}-\d{2}-\d{2}$/.test(to ?? "")) range.$lt = new Date(new Date(`${to}T00:00:00+06:00`).getTime() + 86_400_000);
    if (Object.keys(range).length) q.createdAt = range;

    const total = await AuditLog.countDocuments(q);
    const pages = Math.max(1, Math.ceil(total / perPage));
    const current = Math.min(Math.max(1, page), pages);
    const rows = await AuditLog.find(q).sort({ createdAt: -1 }).skip((current - 1) * perPage).limit(perPage).lean();
    return {
        total,
        pages,
        page: current,
        items: rows.map((r) => ({
            id: String(r._id),
            action: r.action,
            status: r.status,
            actor: r.actor?.email || r.actor?.name ? { name: r.actor.name, email: r.actor.email, role: r.actor.role } : null,
            target: r.target ?? null,
            ip: r.ip,
            userAgent: r.userAgent,
            meta: r.meta ? JSON.parse(JSON.stringify(r.meta)) : null,
            changes: r.changes ? JSON.parse(JSON.stringify(r.changes)) : null,
            createdAt: r.createdAt.toISOString(),
        })),
    };
}

/** Distinct action prefixes ("content", "media", …) for the filter. */
export async function auditActionGroups() {
    await connectDb();
    const actions = await AuditLog.distinct("action");
    return [...new Set(actions.map((a) => a.split(".")[0]))].sort();
}
