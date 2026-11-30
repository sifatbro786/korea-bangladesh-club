import mongoose from "mongoose";

const { Schema } = mongoose;

/**
 * Append-only audit trail. The actor is a snapshot (email/role at the time), so entries stay
 * readable after a user is renamed or deleted. `changes` holds { before, after } for edits
 * (content editors, Phase 2.3+). Removed automatically after AUDIT_LOG_RETENTION_DAYS (TTL).
 */
const auditLogSchema = new Schema(
    {
        action: { type: String, required: true, index: true }, // e.g. auth.login, user.create, page.update
        status: { type: String, enum: ["success", "failure"], default: "success", index: true },
        actor: {
            id: { type: Schema.Types.ObjectId, ref: "User", default: null },
            email: { type: String, default: null },
            name: { type: String, default: null },
            role: { type: String, default: null },
        },
        target: {
            type: { type: String, default: null }, // user | session | page | media | event | post …
            id: { type: String, default: null },
            label: { type: String, default: null },
        },
        ip: { type: String, default: null },
        userAgent: { type: String, default: null },
        meta: { type: Schema.Types.Mixed, default: undefined },
        changes: { type: Schema.Types.Mixed, default: undefined },
        expireAt: { type: Date, required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false }, versionKey: false, minimize: true },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ "actor.id": 1, createdAt: -1 });
auditLogSchema.index({ "target.type": 1, "target.id": 1, createdAt: -1 });
auditLogSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

function appendOnly() {
    throw new Error("AuditLog is append-only");
}
auditLogSchema.pre(["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace"], appendOnly);

export const AuditLog = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
