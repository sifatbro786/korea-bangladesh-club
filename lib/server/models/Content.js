import mongoose from "mongoose";

// Plain ESM (no `server-only`, no "@/" alias) so the seed script can import it.
const { Schema } = mongoose;

/**
 * Singleton content documents: one per page / settings block (`home`, `about`, `site`, …).
 *   en — the full English document (same shape as content/<key>.js)
 *   ko — PARTIAL Korean overrides merged over `en` (arrays by index), same as content/ko/<key>.js
 * The editors (Phase 2.3) validate `en`/`ko` with a per-key schema before saving.
 * `_meta` is a marker written by the seed script: once it exists, MongoDB is the source of truth.
 *
 * Phase 2.3 editing:
 *   draft     — unpublished working copy { en, ko, savedAt, savedBy: { id, name } } or null
 *   draftRev  — bumped on every draft write; the editor sends the rev it loaded (optimistic lock)
 *   version   — published version number; every publish snapshots into ContentVersion
 */
const contentDocumentSchema = new Schema(
    {
        key: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
        en: { type: Schema.Types.Mixed, required: true },
        ko: { type: Schema.Types.Mixed, default: null },
        version: { type: Number, default: 1 },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },

        draft: { type: Schema.Types.Mixed, default: null },
        draftRev: { type: Number, default: 0 },
        publishedAt: { type: Date, default: null },
        publishedBy: {
            id: { type: Schema.Types.ObjectId, ref: "User", default: null },
            name: { type: String, default: null },
        },
    },
    { timestamps: true, versionKey: false, minimize: false },
);

export const CONTENT_ENTRY_KINDS = ["events", "posts", "companies"];

/**
 * Items of a collection (events, news posts, member companies).
 *   key — slug (events/posts) or company key; unique per kind
 *   ko  — partial Korean overrides for this item (keyed by slug, so reordering is safe)
 * Phase 2.4 builds the CRUD on top of this.
 */
const contentEntrySchema = new Schema(
    {
        kind: { type: String, enum: CONTENT_ENTRY_KINDS, required: true },
        key: { type: String, required: true, trim: true, maxlength: 160 },
        order: { type: Number, default: 0 },
        published: { type: Boolean, default: true },
        en: { type: Schema.Types.Mixed, required: true },
        ko: { type: Schema.Types.Mixed, default: null },
        version: { type: Number, default: 1 },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true, versionKey: false, minimize: false },
);

contentEntrySchema.index({ kind: 1, key: 1 }, { unique: true });
contentEntrySchema.index({ kind: 1, published: 1, order: 1 });

/**
 * Published snapshots of a ContentDocument (history + restore). The state before the first
 * publish (the seeded files) is stored as well, so the original can always be restored.
 * Only the newest CONTENT_HISTORY_LIMIT per key are kept.
 */
export const CONTENT_HISTORY_LIMIT = 50;

const contentVersionSchema = new Schema(
    {
        key: { type: String, required: true, maxlength: 60 },
        version: { type: Number, required: true },
        en: { type: Schema.Types.Mixed, required: true },
        ko: { type: Schema.Types.Mixed, default: null },
        publishedAt: { type: Date, default: Date.now },
        publishedBy: {
            id: { type: Schema.Types.ObjectId, ref: "User", default: null },
            name: { type: String, default: null },
        },
        note: { type: String, default: null, maxlength: 200 }, // e.g. "Restored from v3", "Original (seed)"
    },
    { versionKey: false, minimize: false },
);

contentVersionSchema.index({ key: 1, version: -1 }, { unique: true });

export const ContentVersion = mongoose.models.ContentVersion || mongoose.model("ContentVersion", contentVersionSchema);

export const ContentDocument = mongoose.models.ContentDocument || mongoose.model("ContentDocument", contentDocumentSchema);
export const ContentEntry = mongoose.models.ContentEntry || mongoose.model("ContentEntry", contentEntrySchema);
