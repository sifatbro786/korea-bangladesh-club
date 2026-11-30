/** Human labels for audit actions. Unknown actions fall back to the raw key. */
const LABELS = {
    "auth.login": { success: "Signed in", failure: "Failed sign-in" },
    "auth.logout": { success: "Signed out" },
    "user.password_change": { success: "Changed password", failure: "Failed password change" },
    "user.create": { success: "Created user" },
    "security.refresh_reuse": { failure: "Stolen-token alarm — session revoked" },
};

const REASONS = {
    rate_limited: "too many attempts",
    unknown_email: "unknown email",
    bad_password: "wrong password",
    disabled: "account disabled",
    bad_current_password: "wrong current password",
};

export function auditLabel(entry) {
    const label = LABELS[entry.action]?.[entry.status] ?? entry.action;
    const reason = entry.meta?.reason ? REASONS[entry.meta.reason] ?? entry.meta.reason : null;
    return reason ? `${label} · ${reason}` : label;
}
