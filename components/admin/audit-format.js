import { ROLE_LABELS } from "@/lib/server/auth/roles";

/**
 * Turns audit `meta` / `changes` into plain-language rows for the audit log viewer
 * (no raw JSON on screen). Unknown keys fall back to "Camel case → Camel case" labels.
 */

const BYTES = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

const META = {
    role: ["Role", (v) => ROLE_LABELS[v] ?? v],
    via: ["Created by", (v) => (v === "db:setup" ? "Server setup (first super admin)" : v)],
    reason: ["Reason", (v) => v],
    version: ["Version", (v) => v],
    published: ["Published", (v) => (v ? "Yes" : "No")],
    direction: ["Moved", (v) => (v === "up" ? "Up" : "Down")],
    sessionsRevoked: ["Devices signed out", (v) => v],
    otherSessionsRevoked: ["Other devices signed out", (v) => v],
    session: ["Device", (v) => (v === "all" ? "All devices" : "One device")],
    count: ["Rows", (v) => v],
    usage: ["Places still using it", (v) => v],
    tags: ["Site sections refreshed", (v) => v],
    to: ["Sent to", (v) => v],
    bytes: ["File size", BYTES],
    width: ["Width", (v) => `${v}px`],
    height: ["Height", (v) => `${v}px`],
    from: ["Original format", (v) => String(v).toUpperCase()],
    type: ["Form", (v) => v],
    status: ["Status", (v) => v],
    q: ["Search", (v) => v],
    note: ["Note", (v) => v],
};

/** "sessionsRevoked" → "Sessions revoked" */
const humanize = (key) => {
    const s = String(key).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
};

export function formatValue(v) {
    if (v === undefined || v === null || v === "") return "—";
    if (typeof v === "boolean") return v ? "Yes" : "No";
    if (Array.isArray(v)) return v.map(formatValue).join(", ");
    if (typeof v === "object") return Object.entries(v).map(([k, x]) => `${humanize(k)}: ${formatValue(x)}`).join(" · ");
    return String(v);
}

/** @returns {{ label: string, value: string }[]} */
export function metaRows(meta) {
    if (!meta || typeof meta !== "object") return [];
    return Object.entries(meta)
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .map(([k, v]) => {
            const [label, fmt] = META[k] ?? [humanize(k), formatValue];
            return { label, value: formatValue(fmt(v)) };
        });
}

/** ["en", "hero", "title", "2"] → "English › Hero › Title › 2" */
export function fieldPath(segments) {
    if (!segments.length) return "Value";
    return segments
        .map((s) => (s === "en" ? "English" : s === "ko" ? "Korean" : /^\d+$/.test(s) ? `#${s}` : humanize(s)))
        .join(" › ");
}
