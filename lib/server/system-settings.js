import { connectDb } from "./db-core.js";
import { SystemSetting } from "./models/SystemSetting.js";

/**
 * System switches (maintenance, noindex, redirects) for proxy.js + the Settings page.
 * No `server-only` (proxy imports it). Proxy reads are cached per process for CACHE_MS and
 * NEVER block a page for long: a slow/down database gives up after TIMEOUT_MS and the site
 * runs with "no switches" (backs off for 30 s), exactly like before Phase 2.5.
 */

const CACHE_MS = 30_000;
const TIMEOUT_MS = 1_500;
const DOWN_BACKOFF_MS = 30_000;

export const DEFAULT_SETTINGS = Object.freeze({ maintenance: { enabled: false, message: "", messageKo: "" }, noindex: false, redirects: [] });

const state = (globalThis.__kbbccSystem ??= { value: null, at: 0, downUntil: 0, pending: null });

const plain = (doc) =>
    doc
        ? {
              maintenance: { enabled: Boolean(doc.maintenance?.enabled), message: doc.maintenance?.message ?? "", messageKo: doc.maintenance?.messageKo ?? "" },
              noindex: Boolean(doc.noindex),
              redirects: (doc.redirects ?? []).map((r) => ({ from: r.from, to: r.to, permanent: r.permanent !== false })),
              updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
              updatedBy: doc.updatedBy?.name ?? null,
          }
        : { ...DEFAULT_SETTINGS, updatedAt: null, updatedBy: null };

/** Uncached read (Settings page). */
export async function readSystemSettings() {
    await connectDb();
    return plain(await SystemSetting.findOne({ key: "system" }).lean());
}

/** Cached, time-boxed read for proxy.js. Never throws. */
export async function getSystemSettingsCached() {
    const now = Date.now();
    if (state.value && now - state.at < CACHE_MS) return state.value;
    if (!process.env.MONGODB_URI || now < state.downUntil) return state.value ?? DEFAULT_SETTINGS;

    state.pending ??= Promise.race([readSystemSettings(), new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS))])
        .then((value) => {
            state.value = value;
            state.at = Date.now();
            return value;
        })
        .catch(() => {
            state.downUntil = Date.now() + DOWN_BACKOFF_MS;
            return state.value ?? DEFAULT_SETTINGS;
        })
        .finally(() => {
            state.pending = null;
        });
    return state.pending;
}

/** Drop this process's cache (the Settings page calls it after saving). */
export function forgetSystemSettings() {
    state.value = null;
    state.at = 0;
}

export async function saveSystemSettings(values, user) {
    await connectDb();
    const before = plain(await SystemSetting.findOne({ key: "system" }).lean());
    await SystemSetting.updateOne({ key: "system" }, { $set: { ...values, updatedBy: { id: user.id, name: user.name } } }, { upsert: true, runValidators: true });
    forgetSystemSettings();
    return before;
}

// ── Redirect matching ───────────────────────────────────────────────────────────

/** "/Old-Page/" → "/old-page" (redirect keys are stored like this). */
export const normalizePath = (p) => {
    const lower = String(p ?? "").trim().toLowerCase();
    return lower.length > 1 ? lower.replace(/\/+$/, "") : lower;
};

export function findRedirect(redirects, pathname) {
    if (!redirects?.length) return null;
    const path = normalizePath(pathname);
    return redirects.find((r) => r.from === path) ?? null;
}

// ── Maintenance page (served by proxy.js, no React) ──────────────────────────────

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function maintenanceHtml({ message, messageKo }, locale = "en") {
    const en = message || "We're making a few changes to the club's website. Please check back shortly.";
    const ko = messageKo || "클럽 웹사이트를 점검하고 있습니다. 잠시 후 다시 방문해 주세요.";
    const [primary, secondary, lang] = locale === "ko" ? [ko, en, "ko"] : [en, ko, "en"];
    return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>KBBCC — back shortly</title>
<style>html{background:#0b0c0e;color:#9a9891;font:17px/1.6 system-ui,"Segoe UI",sans-serif}main{min-height:100vh;display:grid;place-items:center;padding:2rem}div{max-width:34rem;border-top:1px solid rgba(198,168,124,.2);padding-top:2rem}h1{font:300 2rem/1.2 Georgia,serif;color:#f4f1ea;margin:0 0 1rem}p{margin:.5rem 0}.k{color:#c6a87c;font-size:.8rem;letter-spacing:.18em;text-transform:uppercase}</style></head>
<body><main><div><p class="k">Korea Bangladesh Business &amp; Cultural Club</p><h1>${lang === "ko" ? "곧 돌아옵니다." : "Back shortly."}</h1><p>${esc(primary)}</p><p lang="${lang === "ko" ? "en" : "ko"}">${esc(secondary)}</p></div></main></body></html>`;
}
