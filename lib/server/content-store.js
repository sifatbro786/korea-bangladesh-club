import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { STATIC_DOCUMENTS, STATIC_ENTRIES, STATIC_MEDIA } from "@/content/sources";
import { connectDb } from "./db";
import { ContentDocument, ContentEntry, Media } from "./models";

/**
 * Where site content comes from (Phase 2.2).
 *
 * MongoDB is the source of truth once `npm run db:seed-content` has run. The static files in
 * /content stay as a fallback, so the site still builds and renders when:
 *   - MONGODB_URI / auth env is missing (e.g. a build machine without secrets),
 *   - MongoDB is unreachable (fallback cached for minutes only, so it heals by itself),
 *   - the database has not been seeded yet.
 *
 * Every loader is `"use cache"` with a tag; the admin invalidates exactly what it changed:
 *   content:<key>  one page / settings document
 *   entries:<kind> events | posts | companies
 *   media          the media library
 * lib/content.js turns these raw { en, ko } records into the localized shapes components use.
 */

export const CONTENT_TAG = {
    media: "media",
    document: (key) => `content:${key}`,
    entries: (kind) => `entries:${kind}`,
};

/** Every tag, for "refresh the whole public site". */
export const ALL_CONTENT_TAGS = [
    CONTENT_TAG.media,
    ...Object.keys(STATIC_DOCUMENTS).map(CONTENT_TAG.document),
    ...Object.keys(STATIC_ENTRIES).map(CONTENT_TAG.entries),
];

export const SEED_MARKER_KEY = "_meta";

// ── Connection guard ────────────────────────────────────────────────────────────
// A down database must not make every loader wait for the 8 s server-selection timeout:
// after one failure, skip MongoDB for 30 s and serve the static files.
const RETRY_AFTER_MS = 30_000;
const state = (globalThis.__kbbccContentStore ??= { downUntil: 0 });

/** @returns {Promise<{ ok: true, value: any } | { ok: false }>} */
async function fromDb(label, query) {
    if (!process.env.MONGODB_URI || Date.now() < state.downUntil) return { ok: false };
    try {
        await connectDb();
        return { ok: true, value: await query() };
    } catch (error) {
        state.downUntil = Date.now() + RETRY_AFTER_MS;
        console.warn(`[content] MongoDB unavailable while loading "${label}" — serving the static files. ${error?.message ?? error}`);
        return { ok: false };
    }
}

/** Mongo Mixed values → plain JSON (drops ObjectIds/Dates the cache can't serialise). */
const plain = (value) => (value === undefined || value === null ? null : JSON.parse(JSON.stringify(value)));

const isSeeded = () => ContentDocument.exists({ key: SEED_MARKER_KEY }).then(Boolean);

// ── Loaders (cached) ────────────────────────────────────────────────────────────

/**
 * One singleton document.
 * @param {keyof typeof STATIC_DOCUMENTS} key
 * @returns {Promise<{ en: any, ko: any, source: "db" | "static" }>}
 */
export async function loadDocument(key) {
    "use cache";
    cacheTag(CONTENT_TAG.document(key));

    const res = await fromDb(key, () => ContentDocument.findOne({ key }, { en: 1, ko: 1 }).lean());
    if (res.ok && res.value) {
        cacheLife("max");
        return { en: plain(res.value.en), ko: plain(res.value.ko), source: "db" };
    }

    const fallback = STATIC_DOCUMENTS[key];
    if (!fallback) throw new Error(`[content] Unknown content document: "${key}"`);
    // DB down → retry soon. DB up but not seeded → pick it up within the hour.
    cacheLife(res.ok ? "hours" : "minutes");
    return { ...fallback, source: "static" };
}

/**
 * Published items of a collection, in admin order.
 * @param {keyof typeof STATIC_ENTRIES} kind
 * @returns {Promise<{ key: string, en: any, ko: any }[]>}
 */
export async function loadEntries(kind) {
    "use cache";
    cacheTag(CONTENT_TAG.entries(kind));

    const res = await fromDb(kind, async () => {
        const rows = await ContentEntry.find({ kind, published: true }, { key: 1, en: 1, ko: 1 }).sort({ order: 1, key: 1 }).lean();
        // An empty collection is real only after seeding (the club may have deleted every item).
        if (!rows.length && !(await isSeeded())) return null;
        return rows;
    });
    if (res.ok && res.value) {
        cacheLife("max");
        return res.value.map((r) => ({ key: r.key, en: plain(r.en), ko: plain(r.ko) }));
    }

    const fallback = STATIC_ENTRIES[kind];
    if (!fallback) throw new Error(`[content] Unknown collection: "${kind}"`);
    cacheLife(res.ok ? "hours" : "minutes");
    return fallback;
}

/**
 * Every media record keyed by id, `Media` shape + `altKo`.
 * Static records are the base; database records (seeded + uploads) override them by key, so
 * a reference to an image that was never imported still resolves instead of breaking a page.
 * @returns {Promise<Record<string, import("@/lib/content").Media & { altKo: string | null }>>}
 */
export async function loadMediaMap() {
    "use cache";
    cacheTag(CONTENT_TAG.media);

    const res = await fromDb("media", () =>
        Media.find({}, { key: 1, src: 1, alt: 1, width: 1, height: 1, objectPosition: 1, grade: 1, source: 1, credit: 1, blurDataURL: 1 }).lean(),
    );
    cacheLife(res.ok ? "max" : "minutes");
    if (!res.ok) return STATIC_MEDIA;

    const map = { ...STATIC_MEDIA };
    for (const m of res.value) map[m.key] = toMediaRecord(m);
    return map;
}

/** DB document → the `Media` shape the site has always used. */
export function toMediaRecord(m) {
    return {
        id: m.key,
        src: m.src,
        alt: m.alt?.en ?? "",
        altKo: m.alt?.ko || null,
        width: m.width,
        height: m.height,
        objectPosition: m.objectPosition || "center",
        grade: m.grade,
        source: m.source,
        credit: m.credit ? { name: m.credit.name, url: m.credit.url ?? null } : null,
        ...(m.blurDataURL ? { blurDataURL: m.blurDataURL } : {}),
    };
}

// ── Uncached reads for the admin ────────────────────────────────────────────────

/**
 * All content (database when seeded, else static) — for media usage checks.
 * Never cached: the admin must see the current state before deleting anything.
 * @returns {Promise<{ source: "db" | "static", documents: { key: string, en: any, ko: any }[], entries: { kind: string, key: string, en: any, ko: any }[] }>}
 */
export async function readAllContent() {
    await connectDb();
    if (await isSeeded()) {
        const [docs, entries] = await Promise.all([
            ContentDocument.find({ key: { $ne: SEED_MARKER_KEY } }, { key: 1, en: 1, ko: 1, draft: 1 }).lean(),
            ContentEntry.find({}, { kind: 1, key: 1, en: 1, ko: 1 }).lean(),
        ]);
        return { source: "db", documents: docs, entries };
    }
    return {
        source: "static",
        documents: Object.entries(STATIC_DOCUMENTS).map(([key, d]) => ({ key, ...d })),
        entries: Object.entries(STATIC_ENTRIES).flatMap(([kind, list]) => list.map((e) => ({ kind, ...e }))),
    };
}

/** Counts for the dashboard. */
export async function contentStatus() {
    await connectDb();
    const [seeded, documents, entries, media, uploads] = await Promise.all([
        ContentDocument.findOne({ key: SEED_MARKER_KEY }, { en: 1 }).lean(),
        ContentDocument.countDocuments({ key: { $ne: SEED_MARKER_KEY } }),
        ContentEntry.countDocuments({}),
        Media.countDocuments({}),
        Media.countDocuments({ source: "upload" }),
    ]);
    return {
        seededAt: seeded?.en?.seededAt ?? null,
        documents,
        entries,
        media,
        uploads,
        expectedDocuments: Object.keys(STATIC_DOCUMENTS).length,
    };
}
