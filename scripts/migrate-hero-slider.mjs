/**
 * One-off migration (2026-11-30): homepage hero "Seoul | Dhaka" diptych → background slider.
 *   npm run db:migrate-hero               apply
 *   npm run db:migrate-hero -- --dry-run  show what would change, write nothing
 *
 * - Adds the three new slider photos to the media library (only if missing).
 * - In the `home` document (live AND any unpublished draft): removes `hero.panes` and adds
 *   `hero.interval` + `hero.slides` (+ Korean slide labels) from content/home.js.
 *   The hero headline, text and link are NOT touched (they keep whatever the admin published).
 * - Live change = a new published version with a history snapshot, so it can be restored from
 *   Admin → Pages → Home page → History.
 * Safe to re-run: a document that already has `hero.slides` is left alone.
 * Afterwards on a running server: admin dashboard → "Refresh public site".
 */
import mongoose from "mongoose";
import { STATIC_DOCUMENTS, STATIC_MEDIA } from "../content/sources.js";
import { CONTENT_HISTORY_LIMIT, ContentDocument, ContentVersion, Media } from "../lib/server/models/index.js";

const DRY = process.argv.includes("--dry-run");
const NEW_MEDIA = ["hero-trade-port-dusk", "hero-culture-lanterns", "hero-investment-yeouido"];
const NOTE = "Hero slider (migration)";

function fail(message) {
    console.error(`\n✗ ${message}\n`);
    process.exit(1);
}

const uri = process.env.MONGODB_URI?.trim() || fail("MONGODB_URI is not set in .env");
const dbName = process.env.MONGODB_DB_NAME?.trim() || "kbbcc";
try {
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
} catch (error) {
    fail(`Could not connect to MongoDB (${dbName}): ${error.message}`);
}
console.log(`Connected to "${dbName}"${DRY ? " (dry run — nothing is written)" : ""}.`);

// 1. Media.
for (const id of NEW_MEDIA) {
    const m = STATIC_MEDIA[id] ?? fail(`content/media.js has no "${id}"`);
    if (await Media.exists({ key: id })) {
        console.log(`  · media ${id}: already in the library`);
        continue;
    }
    if (!DRY) {
        await Media.create({
            key: id,
            src: m.src,
            alt: { en: m.alt ?? "", ko: m.altKo ?? "" },
            width: m.width,
            height: m.height,
            objectPosition: m.objectPosition ?? "center",
            grade: m.grade ?? "soft",
            source: m.source,
            credit: m.credit ?? null,
            blurDataURL: m.blurDataURL ?? null,
        });
    }
    console.log(`  ✓ media ${id}: added`);
}

// 2. Home document.
const file = STATIC_DOCUMENTS.home;
const { interval, slides } = file.en.hero;
const slidesKo = file.ko?.hero?.slides ?? null;

/** { en, ko } → same with the hero converted, or null if it already is a slider. */
function convert(en, ko) {
    if (!en?.hero || Array.isArray(en.hero.slides)) return null;
    const { panes: _panes, ...heroEn } = en.hero;
    const nextEn = { ...en, hero: { ...heroEn, interval, slides } };
    let nextKo = ko ?? null;
    if (ko?.hero) {
        const { panes: _p, ...heroKo } = ko.hero;
        nextKo = { ...ko, hero: { ...heroKo, ...(slidesKo ? { slides: slidesKo } : {}) } };
    } else if (slidesKo) {
        nextKo = { ...(ko ?? {}), hero: { slides: slidesKo } };
    }
    return { en: nextEn, ko: nextKo };
}

const doc = (await ContentDocument.findOne({ key: "home" }).lean()) ?? fail('No "home" document — run `npm run db:seed-content` first.');

const live = convert(doc.en, doc.ko);
const draft = doc.draft ? convert(doc.draft.en, doc.draft.ko) : null;

if (!live && !draft) {
    console.log("  · home: hero is already a slider — nothing to do.");
} else if (!DRY) {
    const now = new Date();
    const set = {};
    if (live) {
        // Keep the pre-migration state restorable even if it was never published through the admin.
        if (!(await ContentVersion.exists({ key: "home", version: doc.version }))) {
            await ContentVersion.create({ key: "home", version: doc.version, en: doc.en, ko: doc.ko ?? null, publishedAt: doc.publishedAt ?? doc.updatedAt ?? now, note: "Before hero slider" });
        }
        const version = doc.version + 1;
        await ContentVersion.create({ key: "home", version, en: live.en, ko: live.ko, publishedAt: now, note: NOTE });
        Object.assign(set, { en: live.en, ko: live.ko, version, publishedAt: now, publishedBy: { id: null, name: NOTE } });
        const stale = await ContentVersion.find({ key: "home" }, { _id: 1 }).sort({ version: -1 }).skip(CONTENT_HISTORY_LIMIT).lean();
        if (stale.length) await ContentVersion.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
    }
    if (draft) Object.assign(set, { "draft.en": draft.en, "draft.ko": draft.ko });
    // Filter on the version we read, so a publish that happened meanwhile is never overwritten.
    const res = await ContentDocument.updateOne({ key: "home", version: doc.version }, { $set: set, ...(draft ? { $inc: { draftRev: 1 } } : {}) });
    if (!res.modifiedCount) fail("The home page was changed while migrating — run the script again.");
}
if (live) console.log(`  ✓ home (live): hero → ${slides.length} slides${DRY ? "" : ` · published as v${doc.version + 1}`}`);
if (draft) console.log("  ✓ home (unpublished draft): hero → slides");

await mongoose.disconnect();
console.log(DRY ? "Dry run finished." : "Done. On a running server: admin dashboard → “Refresh public site” (or restart).");
