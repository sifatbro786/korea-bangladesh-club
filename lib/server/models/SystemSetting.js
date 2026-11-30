import mongoose from "mongoose";

// Plain ESM (no `server-only`, no "@/" alias): proxy.js and scripts import it.
const { Schema } = mongoose;

/**
 * Site-wide switches read by proxy.js on every page request (cached ~30 s per process):
 * maintenance mode, search-engine blocking (noindex) and redirects. One document, key "system".
 */
const redirectSchema = new Schema(
    {
        from: { type: String, required: true, maxlength: 300 }, // path, lower-case, no trailing slash
        to: { type: String, required: true, maxlength: 500 }, // path or https URL
        permanent: { type: Boolean, default: true },
    },
    { _id: false },
);

const systemSettingSchema = new Schema(
    {
        key: { type: String, required: true, unique: true, default: "system" },
        maintenance: {
            enabled: { type: Boolean, default: false },
            message: { type: String, default: "", maxlength: 500 },
            messageKo: { type: String, default: "", maxlength: 500 },
        },
        noindex: { type: Boolean, default: false },
        redirects: { type: [redirectSchema], default: [] },
        updatedBy: { id: { type: Schema.Types.ObjectId, ref: "User", default: null }, name: { type: String, default: null } },
    },
    { timestamps: true, versionKey: false },
);

export const SystemSetting = mongoose.models.SystemSetting || mongoose.model("SystemSetting", systemSettingSchema);
