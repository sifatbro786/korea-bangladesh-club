/**
 * Roles + permissions (RBAC). Pure module: used by models, server code, the seed script and
 * client components (to hide nav items) — no server-only imports here.
 *
 * Authorization is always enforced on the server (DAL / Server Actions); hiding UI is cosmetic.
 */

export const ROLES = ["super_admin", "admin", "editor", "viewer"];
export const USER_STATUS = ["active", "disabled"];

export const ROLE_LABELS = {
    super_admin: "Super admin",
    admin: "Admin",
    editor: "Editor",
    viewer: "Viewer",
};

const ALL = ROLES;
const STAFF = ["super_admin", "admin"];
const WRITERS = ["super_admin", "admin", "editor"];

/** permission → roles allowed. */
export const PERMISSIONS = {
    "dashboard.view": ALL,

    "content.read": ALL,
    "content.edit": WRITERS,
    "content.publish": STAFF,

    "media.read": ALL,
    "media.upload": WRITERS,
    "media.delete": STAFF,

    "inbox.read": WRITERS,
    "inbox.manage": STAFF,

    "seo.manage": STAFF,

    "users.read": STAFF,
    "users.manage": STAFF, // admins can't touch super admins — enforced in the users module (Phase 2.5)

    "audit.read": STAFF,
    "settings.manage": ["super_admin"],
};

/**
 * @param {string | undefined} role
 * @param {keyof typeof PERMISSIONS} permission
 */
export function can(role, permission) {
    return Boolean(role && PERMISSIONS[permission]?.includes(role));
}
