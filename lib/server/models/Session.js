import mongoose from "mongoose";

const { Schema } = mongoose;

/**
 * One document per signed-in device. The refresh token itself is never stored — only its
 * SHA-256. Each refresh rotates the token; the previous hash is kept so a replayed (stolen)
 * token can be detected and the whole session revoked.
 */
const sessionSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        refreshHash: { type: String, required: true, unique: true },
        prevRefreshHash: { type: String, default: null, index: true },
        rotatedAt: { type: Date, default: null },

        ip: { type: String, default: null },
        userAgent: { type: String, default: null },
        lastUsedAt: { type: Date, default: Date.now },

        /** Sliding idle expiry (refresh TTL), never past absoluteExpiresAt. TTL index removes the doc. */
        expiresAt: { type: Date, required: true },
        absoluteExpiresAt: { type: Date, required: true },

        revokedAt: { type: Date, default: null },
        revokedReason: { type: String, default: null }, // logout | refresh_reuse | password_change | admin | user_inactive
    },
    { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = mongoose.models.Session || mongoose.model("Session", sessionSchema);
