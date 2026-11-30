/** Human labels for audit actions. Unknown actions fall back to the raw key. */
const LABELS = {
    "auth.login": { success: "Signed in", failure: "Failed sign-in" },
    "auth.logout": { success: "Signed out" },
    "user.password_change": { success: "Changed password", failure: "Failed password change" },
    "user.create": { success: "Created user" },
    "security.refresh_reuse": { failure: "Stolen-token alarm — session revoked" },
    "media.upload": { success: "Uploaded an image", failure: "Image upload refused" },
    "media.update": { success: "Edited image details" },
    "media.delete": { success: "Deleted an image", failure: "Image delete refused" },
    "content.refresh": { success: "Refreshed the public site" },
    "content.save_draft": { success: "Saved a draft" },
    "content.publish": { success: "Published a page" },
    "content.discard_draft": { success: "Discarded a draft" },
    "content.restore": { success: "Restored an old version to the draft" },
    "entry.create": { success: "Created an item" },
    "entry.update": { success: "Edited an item" },
    "entry.publish": { success: "Published an item" },
    "entry.unpublish": { success: "Unpublished an item" },
    "entry.reorder": { success: "Reordered an item" },
    "entry.delete": { success: "Deleted an item" },
    "inbox.status": { success: "Changed a submission's status" },
    "inbox.note": { success: "Added a note to a submission" },
    "inbox.delete": { success: "Deleted a submission" },
    "inbox.export": { success: "Exported the inbox (CSV)" },
    "user.access": { success: "Changed a user's role or status" },
    "user.password_reset": { success: "Reset a user's password" },
    "user.sessions_revoke": { success: "Signed out a user's devices" },
    "settings.update": { success: "Changed site settings" },
    "mail.test": { success: "Sent a test email", failure: "Test email failed" },
};

const REASONS = {
    rate_limited: "too many attempts",
    unknown_email: "unknown email",
    bad_password: "wrong password",
    disabled: "account disabled",
    bad_current_password: "wrong current password",
    in_use: "still used on the site",
};

export function auditLabel(entry) {
    const label = LABELS[entry.action]?.[entry.status] ?? entry.action;
    const reason = entry.meta?.reason ? REASONS[entry.meta.reason] ?? entry.meta.reason : null;
    return reason ? `${label} · ${reason}` : label;
}
