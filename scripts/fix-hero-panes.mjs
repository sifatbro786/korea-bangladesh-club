/**
 * One-off repair (2026-12-02): put the homepage hero's Seoul | Dhaka photo panes back in MongoDB.
 * Needed only if `npm run db:migrate-hero` (the reverted slider) was ever run: it replaced
 * `hero.panes` with `hero.slides`, so the hero crashes ("data.panes is not iterable").
 *   npm run db:fix-hero               apply
 *   npm run db:fix-hero -- --dry-run  show what would change, write nothing
 * - Live content AND any unpublished draft: `hero.panes` from content/home.js (+ Korean labels),
 *   `hero.slides` / `hero.interval` removed. Headline, text and link are NOT touched.
 * - Live change = a new published version with a history snapshot.
 * Safe to re-run: a home page that already has both panes is left alone.
 * Afterwards on a running server: admin dashboard → "Refresh public site" (or restart `npm run dev`).
 */
import mongoose from "mongoose";
import { STATIC_DOCUMENTS } from "../content/sources.js";
import { CONTENT_HISTORY_LIMIT, ContentDocument, ContentVersion } from "../lib/server/models/index.js";

const DRY = process.argv.includes("--dry-run");
const NOTE = "Hero photo panes restored";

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

const file = STATIC_DOCUMENTS.home;
const panes = file.en.hero.panes;
const panesKo = file.ko?.hero?.panes ?? null;

/** { en, ko } → repaired copy, or null when the hero already has its two panes. */
function repair(en, ko) {
    if (!en?.hero) return null;
    if (Array.isArray(en.hero.panes) && en.hero.panes.length >= 2) return null;
    const { slides: _s, interval: _i, ...heroEn } = en.hero;
    const nextEn = { ...en, hero: { ...heroEn, panes } };
    let nextKo = ko ?? null;
    const { slides: _ks, ...heroKo } = ko?.hero ?? {};
    if (ko?.hero || panesKo) nextKo = { ...(ko ?? {}), hero: { ...heroKo, ...(panesKo ? { panes: panesKo } : {}) } };
    return { en: nextEn, ko: nextKo };
}

const doc = (await ContentDocument.findOne({ key: "home" }).lean()) ?? fail('No "home" document in this database.');
const live = repair(doc.en, doc.ko);
const draft = doc.draft ? repair(doc.draft.en, doc.draft.ko) : null;

if (!live && !draft) {
    console.log("  · home: hero already has its Seoul | Dhaka panes — nothing to do.");
} else if (!DRY) {
    const now = new Date();
    const set = {};
    if (live) {
        const version = doc.version + 1;
        await ContentVersion.create({ key: "home", version, en: live.en, ko: live.ko, publishedAt: now, note: NOTE });
        Object.assign(set, { en: live.en, ko: live.ko, version, publishedAt: now, publishedBy: { id: null, name: NOTE } });
        const stale = await ContentVersion.find({ key: "home" }, { _id: 1 }).sort({ version: -1 }).skip(CONTENT_HISTORY_LIMIT).lean();
        if (stale.length) await ContentVersion.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
    }
    if (draft) Object.assign(set, { "draft.en": draft.en, "draft.ko": draft.ko });
    const res = await ContentDocument.updateOne({ key: "home", version: doc.version }, { $set: set, ...(draft ? { $inc: { draftRev: 1 } } : {}) });
    if (!res.modifiedCount) fail("The home page was changed while repairing — run the script again.");
}
if (live) console.log(`  ✓ home (live): Seoul | Dhaka panes restored${DRY ? "" : ` · published as v${doc.version + 1}`}`);
if (draft) console.log("  ✓ home (unpublished draft): panes restored");

await mongoose.disconnect();
console.log(DRY ? "Dry run finished." : "Done. Admin dashboard → “Refresh public site” (or restart npm run dev).");
