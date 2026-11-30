import { ROLE_LABELS } from "@/lib/server/auth/roles";

const HINTS = {
    super_admin: "everything, incl. users and settings",
    admin: "publish, delete, inbox, users, audit",
    editor: "edit drafts, upload images, read inbox",
    viewer: "read only",
};

/** Roles the actor may hand out (admins can't create super admins). */
export const assignableRoles = (actorRole) =>
    Object.entries(ROLE_LABELS)
        .filter(([value]) => actorRole === "super_admin" || value !== "super_admin")
        .map(([value, label]) => ({ value, label, hint: HINTS[value] }));
