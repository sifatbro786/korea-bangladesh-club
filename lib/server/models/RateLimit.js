import mongoose from "mongoose";

const { Schema } = mongoose;

/**
 * Fixed-window counters, shared by every server process (works with PM2 cluster / several
 * instances, unlike an in-memory Map). `key` = scope + window index; `scope` lets a bucket be
 * cleared (e.g. after a successful sign-in). Expired windows are removed by the TTL index.
 */
const rateLimitSchema = new Schema(
    {
        key: { type: String, required: true, unique: true },
        scope: { type: String, required: true, index: true },
        count: { type: Number, default: 0 },
        expiresAt: { type: Date, required: true },
    },
    { versionKey: false },
);

rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimit = mongoose.models.RateLimit || mongoose.model("RateLimit", rateLimitSchema);
