import mongoose from "mongoose";
import { ROLES, USER_STATUS } from "../auth/roles.js";

// Models are plain ESM (no `server-only`, no "@/" alias) so scripts/db-setup.mjs can import them.
const { Schema } = mongoose;

const userSchema = new Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 120 },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
        passwordHash: { type: String, required: true, select: false },
        role: { type: String, enum: ROLES, default: "editor", index: true },
        status: { type: String, enum: USER_STATUS, default: "active", index: true },

        /** Bump to invalidate every access token of this user at once (role change, disable). */
        tokenVersion: { type: Number, default: 0 },
        /** Set by setup / admin reset; the panel sends the user to /admin/account until changed. */
        mustChangePassword: { type: Boolean, default: false },
        passwordChangedAt: { type: Date, default: null },

        failedLoginCount: { type: Number, default: 0 },
        lastLoginAt: { type: Date, default: null },
        lastLoginIp: { type: String, default: null },

        createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true, versionKey: false },
);

userSchema.set("toJSON", {
    transform(_doc, ret) {
        delete ret.passwordHash;
        return ret;
    },
});

export const User = mongoose.models.User || mongoose.model("User", userSchema);
