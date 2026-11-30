import mongoose from "mongoose";

// Plain ESM (no `server-only`, no "@/" alias) so scripts can import it.
const { Schema } = mongoose;

export const SUBMISSION_TYPES = ["membership", "contact"];
export const SUBMISSION_STATUS = ["new", "in_progress", "done", "declined", "spam"];

/**
 * Website form submissions (membership applications + contact messages) — the admin inbox.
 * Retention follows the privacy notice (content/legal.js): enquiries 2 years, declined
 * applications 12 months, spam 30 days. `expireAt` is set from the status (TTL index);
 * accepted members' applications (done) have no expiry — they become membership records.
 */
const noteSchema = new Schema(
    {
        text: { type: String, required: true, maxlength: 2000 },
        by: { id: { type: Schema.Types.ObjectId, ref: "User" }, name: String },
        at: { type: Date, default: Date.now },
    },
    { _id: true },
);

const submissionSchema = new Schema(
    {
        type: { type: String, enum: SUBMISSION_TYPES, required: true },
        status: { type: String, enum: SUBMISSION_STATUS, default: "new" },
        locale: { type: String, default: "en" },
        /** Validated form fields (see lib/server/forms.js). */
        data: { type: Schema.Types.Mixed, required: true },
        /** Lower-cased email, for search and duplicate checks. */
        email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
        name: { type: String, required: true, trim: true, maxlength: 120 },
        notes: { type: [noteSchema], default: [] },
        /** SHA-256(ip + secret) — enough to spot repeat abuse without storing the address. */
        ipHash: { type: String, default: null },
        userAgent: { type: String, default: null, maxlength: 300 },
        mail: {
            sentAt: { type: Date, default: null },
            error: { type: String, default: null },
        },
        handledBy: { id: { type: Schema.Types.ObjectId, ref: "User", default: null }, name: { type: String, default: null } },
        expireAt: { type: Date, default: null },
    },
    { timestamps: true, versionKey: false, minimize: false },
);

submissionSchema.index({ createdAt: -1 });
submissionSchema.index({ type: 1, status: 1, createdAt: -1 });
submissionSchema.index({ email: 1 });
submissionSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

const DAY = 86_400_000;
/** Expiry for a status (null = keep). */
export function expiryFor(type, status, from = Date.now()) {
    if (status === "spam") return new Date(from + 30 * DAY);
    if (type === "membership") return status === "declined" ? new Date(from + 365 * DAY) : null;
    return new Date(from + 730 * DAY); // contact: two years
}

export const Submission = mongoose.models.Submission || mongoose.model("Submission", submissionSchema);
