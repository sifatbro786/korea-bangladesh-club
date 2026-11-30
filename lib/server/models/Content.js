import mongoose from "mongoose";

// Plain ESM (no `server-only`, no "@/" alias) so the seed script can import it.
const { Schema } = mongoose;

/**
 * Singleton content documents: one per page / settings block (`home`, `about`, `site`, …).
 *   en — the full English document (same shape as content/<key>.js)
 *   ko — PARTIAL Korean overrides merged over `en` (arrays by index), same as content/ko/<key>.js
 * The editors (Phase 2.3) validate `en`/`ko` with a per-key schema before saving.
 * `_meta` is a marker written by the seed script: once it exists, MongoDB is the source of truth.
 */
const contentDocumentSchema = new Schema(
    {
        key: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
        en: { type: Schema.Types.Mixed, required: true },
        ko: { type: Schema.Types.Mixed, default: null },
        version: { type: Number, default: 1 },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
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

export const ContentDocument = mongoose.models.ContentDocument || mongoose.model("ContentDocument", contentDocumentSchema);
export const ContentEntry = mongoose.models.ContentEntry || mongoose.model("ContentEntry", contentEntrySchema);
