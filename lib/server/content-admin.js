import "server-only";
import { getContentSchema } from "@/lib/content-schemas";
import { STATIC_MEDIA } from "@/content/sources";
import { SEED_MARKER_KEY } from "./content-store";
import { validateContent } from "./content-validation";
import { connectDb } from "./db";
import { CONTENT_HISTORY_LIMIT, ContentDocument, ContentVersion, Media } from "./models";

/**
 * Draft → publish workflow for singleton content documents (Phase 2.3).
 *
 *   saveDraft   validate → document.draft (published content untouched, site unchanged)
 *   publish     validate → document.en/ko, version+1, snapshot in ContentVersion, draft cleared
 *   discard     draft cleared
 *   restore     an old version → draft (review, then publish — never live in one click)
 *
 * Every write is guarded by `draftRev` (optimistic lock): if someone else saved since the
 * editor loaded, the write is refused instead of silently overwriting their work.
 * Callers (Server Actions) do auth, audit and cache invalidation.
 */

const plain = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));
const actorOf = (user) => ({ id: user.id, name: user.name ?? user.email });

export class ContentConflictError extends Error {
    constructor() {
        super("Someone else saved this page while you were editing. Reload to see their changes — copy your edits first.");
    }
}

/** Which of these media ids exist (library, or static files not imported yet). */
async function existingMedia(ids) {
    const rows = await Media.find({ key: { $in: ids } }, { key: 1 }).lean();
    const found = new Set(rows.map((r) => r.key));
    for (const id of ids) if (STATIC_MEDIA[id]) found.add(id);
    return found;
}

/** Overview for /admin/pages. */
export async function listContentDocuments() {
    await connectDb();
    const rows = await ContentDocument.find(
        { key: { $ne: SEED_MARKER_KEY } },
        { key: 1, version: 1, publishedAt: 1, publishedBy: 1, "draft.savedAt": 1, "draft.savedBy": 1, updatedAt: 1 },
    ).lean();
    return rows.map((r) => ({
        key: r.key,
        version: r.version ?? 1,
        publishedAt: r.publishedAt?.toISOString() ?? null,
        publishedBy: r.publishedBy?.name ?? null,
        draft: r.draft ? { savedAt: r.draft.savedAt ?? null, savedBy: r.draft.savedBy?.name ?? null } : null,
    }));
}

/** Everything the editor needs. Null when the document isn't in MongoDB yet (not seeded). */
export async function getEditorState(key) {
    await connectDb();
    const doc = await ContentDocument.findOne({ key }).lean();
    if (!doc) return null;
    return {
        key,
        version: doc.version ?? 1,
        draftRev: doc.draftRev ?? 0,
        published: { en: plain(doc.en), ko: plain(doc.ko), publishedAt: doc.publishedAt?.toISOString() ?? null, publishedBy: doc.publishedBy?.name ?? null },
        draft: doc.draft ? { en: plain(doc.draft.en), ko: plain(doc.draft.ko), savedAt: doc.draft.savedAt ?? null, savedBy: doc.draft.savedBy?.name ?? null, note: doc.draft.note ?? null } : null,
    };
}

/** Validate the editor's (form-shaped) payload and return it in the stored shape. */
async function validated(key, payload) {
    const schema = getContentSchema(key);
    if (!schema) return { ok: false, fieldErrors: {}, error: "This document has no editor yet." };
    const v = await validateContent(schema, payload, existingMedia);
    if (!v.ok || !schema.adapter) return v;
    return { ok: true, ...schema.adapter.save({ en: v.en, ko: v.ko }) };
}

/**
 * @returns {Promise<{ ok: true, draftRev: number } | { ok: false, fieldErrors: object, error?: string }>}
 */
export async function saveDraft(key, payload, rev, user) {
    const v = await validated(key, payload);
    if (!v.ok) return v;
    await connectDb();
    const updated = await ContentDocument.findOneAndUpdate(
        { key, draftRev: rev },
        { $set: { draft: { en: v.en, ko: v.ko, savedAt: new Date().toISOString(), savedBy: actorOf(user) } }, $inc: { draftRev: 1 } },
        { returnDocument: "after", projection: { draftRev: 1 }, lean: true },
    );
    if (!updated) throw new ContentConflictError();
    return { ok: true, draftRev: updated.draftRev };
}

/**
 * Publish the payload (what's on screen — saved or not).
 * @returns {Promise<{ ok: true, version: number, draftRev: number, before: object, after: object } | { ok: false, fieldErrors: object, error?: string }>}
 */
export async function publish(key, payload, rev, user) {
    const v = await validated(key, payload);
    if (!v.ok) return v;
    await connectDb();

    const current = await ContentDocument.findOne({ key }, { en: 1, ko: 1, version: 1, draftRev: 1, publishedAt: 1, publishedBy: 1, createdAt: 1 }).lean();
    if (!current) return { ok: false, fieldErrors: {}, error: "This document isn't in the database yet." };
    if ((current.draftRev ?? 0) !== rev) throw new ContentConflictError();
    const fromVersion = current.version ?? 1;

    // Keep the pre-edit state restorable (the seeded files have no snapshot yet).
    await ContentVersion.updateOne(
        { key, version: fromVersion },
        {
            $setOnInsert: {
                en: current.en,
                ko: current.ko ?? null,
                publishedAt: current.publishedAt ?? current.createdAt ?? new Date(),
                publishedBy: current.publishedBy?.name ? current.publishedBy : { id: null, name: "Imported from the code files" },
                note: current.publishedAt ? null : "Original (seeded from the code files)",
            },
        },
        { upsert: true },
    );

    const version = fromVersion + 1;
    const now = new Date();
    const updated = await ContentDocument.findOneAndUpdate(
        { key, draftRev: rev, version: fromVersion },
        {
            $set: { en: v.en, ko: v.ko, version, draft: null, publishedAt: now, publishedBy: actorOf(user), updatedBy: user.id },
            $inc: { draftRev: 1 },
        },
        { returnDocument: "after", projection: { draftRev: 1 }, lean: true },
    );
    if (!updated) throw new ContentConflictError();

    await ContentVersion.create({ key, version, en: v.en, ko: v.ko, publishedAt: now, publishedBy: actorOf(user), note: payload.note ?? null });

    // Prune old history.
    const stale = await ContentVersion.find({ key }, { _id: 1 }).sort({ version: -1 }).skip(CONTENT_HISTORY_LIMIT).lean();
    if (stale.length) await ContentVersion.deleteMany({ _id: { $in: stale.map((s) => s._id) } });

    return { ok: true, version, draftRev: updated.draftRev, before: { en: current.en, ko: current.ko ?? null }, after: { en: v.en, ko: v.ko } };
}

export async function discardDraft(key, rev) {
    await connectDb();
    const updated = await ContentDocument.findOneAndUpdate({ key, draftRev: rev }, { $set: { draft: null }, $inc: { draftRev: 1 } }, { returnDocument: "after", projection: { draftRev: 1 }, lean: true });
    if (!updated) throw new ContentConflictError();
    return { ok: true, draftRev: updated.draftRev };
}

/** Version list, newest first (no content bodies). */
export async function listVersions(key) {
    await connectDb();
    const rows = await ContentVersion.find({ key }, { version: 1, publishedAt: 1, publishedBy: 1, note: 1 }).sort({ version: -1 }).lean();
    return rows.map((r) => ({ version: r.version, publishedAt: r.publishedAt?.toISOString() ?? null, publishedBy: r.publishedBy?.name ?? null, note: r.note ?? null }));
}

export async function getVersion(key, version) {
    await connectDb();
    const row = await ContentVersion.findOne({ key, version }).lean();
    return row ? { version: row.version, en: plain(row.en), ko: plain(row.ko), publishedAt: row.publishedAt?.toISOString() ?? null, publishedBy: row.publishedBy?.name ?? null, note: row.note ?? null } : null;
}

/** Copy an old version into the draft (replacing any draft). Not live until published. */
export async function restoreToDraft(key, version, user) {
    const snapshot = await getVersion(key, version);
    if (!snapshot) return { ok: false, error: "That version no longer exists." };
    await connectDb();
    const updated = await ContentDocument.findOneAndUpdate(
        { key },
        { $set: { draft: { en: snapshot.en, ko: snapshot.ko, savedAt: new Date().toISOString(), savedBy: actorOf(user), note: `Restored from version ${version}` } }, $inc: { draftRev: 1 } },
        { returnDocument: "after", projection: { draftRev: 1 }, lean: true },
    );
    if (!updated) return { ok: false, error: "This document isn't in the database yet." };
    return { ok: true, draftRev: updated.draftRev };
}

/** Every media item for the picker (small fields only). */
export async function listMediaOptions() {
    await connectDb();
    const rows = await Media.find({}, { key: 1, src: 1, "alt.en": 1, width: 1, height: 1, source: 1 }).sort({ createdAt: -1 }).limit(2000).lean();
    return rows.map((m) => ({ key: m.key, src: m.src, alt: m.alt?.en ?? "", width: m.width, height: m.height, source: m.source }));
}
