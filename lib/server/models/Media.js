import mongoose from "mongoose";

// Plain ESM (no `server-only`, no "@/" alias) so the seed script can import it.
const { Schema } = mongoose;

export const MEDIA_GRADES = ["club", "soft", "none"];
export const MEDIA_SOURCES = ["club", "unsplash", "pexels", "upload"];
/** Media keys are the ids content documents reference (`image: "hero-seoul-alley"`). */
export const MEDIA_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{0,119}$/;

const creditSchema = new Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 120 },
        url: { type: String, trim: true, maxlength: 500, default: null },
    },
    { _id: false },
);

/** Present only for files stored in MEDIA_DIR (source "upload"). */
const fileSchema = new Schema(
    {
        name: { type: String, required: true }, // file name inside MEDIA_DIR, e.g. "club-lounge-k3f9q2.webp"
        bytes: { type: Number, required: true },
        format: { type: String, required: true }, // stored format (webp)
        originalName: { type: String, default: null, maxlength: 255 },
        originalFormat: { type: String, default: null }, // jpeg | png | webp | avif | gif
        sha256: { type: String, required: true }, // of the ORIGINAL upload — duplicate detection
    },
    { _id: false },
);

/**
 * One record per image the site can show. Mirrors `content/media.js`; the site reads it through
 * lib/content.js → `getMedia(key)`, which returns the same `Media` shape as before.
 */
const mediaSchema = new Schema(
    {
        key: { type: String, required: true, unique: true, trim: true, match: MEDIA_KEY_PATTERN },
        src: { type: String, required: true, maxlength: 1000 },
        alt: {
            en: { type: String, default: "", trim: true, maxlength: 500 },
            ko: { type: String, default: "", trim: true, maxlength: 500 },
        },
        width: { type: Number, required: true, min: 1 },
        height: { type: Number, required: true, min: 1 },
        objectPosition: { type: String, default: "center", maxlength: 40 },
        grade: { type: String, enum: MEDIA_GRADES, default: "soft" },
        source: { type: String, enum: MEDIA_SOURCES, required: true, index: true },
        credit: { type: creditSchema, default: null },
        blurDataURL: { type: String, default: null, maxlength: 4000 },
        file: { type: fileSchema, default: null },

        uploadedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true, versionKey: false },
);

mediaSchema.index({ createdAt: -1 });
mediaSchema.index({ "file.sha256": 1 }, { partialFilterExpression: { "file.sha256": { $type: "string" } } });

export const Media = mongoose.models.Media || mongoose.model("Media", mediaSchema);
