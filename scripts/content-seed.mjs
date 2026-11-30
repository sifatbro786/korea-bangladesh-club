/**
 * Import the static content (/content/*.js + /content/ko/*) into MongoDB.
 *   npm run db:seed-content                 insert what is missing; never overwrites admin edits
 *   npm run db:seed-content -- --dry-run    show what would happen, write nothing
 *   npm run db:seed-content -- --force      overwrite existing documents/entries/media with the files
 *                                           (uploads are never touched)
 *
 * Writes the `_meta` marker last: from then on the site treats MongoDB as the source of truth
 * (an empty collection stays empty instead of falling back to the files).
 * After seeding a running server, press "Refresh public site" on the admin dashboard
 * (or restart it) so cached pages pick up the database.
 */
import mongoose from "mongoose";
import { STATIC_DOCUMENTS, STATIC_ENTRIES, STATIC_MEDIA } from "../content/sources.js";
import { ContentDocument, ContentEntry, Media } from "../lib/server/models/index.js";

const args = new Set(process.argv.slice(2));
const FORCE = args.has("--force");
const DRY = args.has("--dry-run");

const env = (key, fallback) => process.env[key]?.trim() || fallback;
function fail(message) {
    console.error(`\n✗ ${message}\n`);
    process.exit(1);
}

const uri = env("MONGODB_URI") ?? fail("MONGODB_URI is not set in .env");
const dbName = env("MONGODB_DB_NAME", "kbbcc");
try {
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
} catch (error) {
    fail(`Could not connect to MongoDB (${dbName}): ${error.message}`);
}
console.log(`Connected to "${dbName}"${DRY ? " (dry run — nothing is written)" : ""}${FORCE ? " · --force" : ""}.`);

for (const model of [Media, ContentDocument, ContentEntry]) await model.syncIndexes();

/** Insert-if-missing, or overwrite with --force. Returns "inserted" | "updated" | "kept". */
async function upsert(Model, filter, values) {
    const exists = await Model.exists(filter);
    if (DRY) return exists ? (FORCE ? "updated" : "kept") : "inserted";
    if (!exists) {
        await Model.create({ ...filter, ...values });
        return "inserted";
    }
    if (!FORCE) return "kept";
    const update = Model === Media ? { $set: values } : { $set: values, $inc: { version: 1 } };
    await Model.updateOne(filter, update, { runValidators: true });
    return "updated";
}

const tally = () => ({ inserted: 0, updated: 0, kept: 0 });
const report = (label, t) => console.log(`  ✓ ${label.padEnd(18)} ${t.inserted} new · ${t.updated} overwritten · ${t.kept} kept`);

// 1. Media first (documents reference it).
const mediaTally = tally();
for (const m of Object.values(STATIC_MEDIA)) {
    const existing = await Media.findOne({ key: m.id }, { source: 1 }).lean();
    if (existing?.source === "upload") {
        mediaTally.kept++;
        continue;
    }
    const result = await upsert(Media, { key: m.id }, {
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
    mediaTally[result]++;
}
report("media", mediaTally);

// 2. Singleton documents.
const docTally = tally();
for (const [key, doc] of Object.entries(STATIC_DOCUMENTS)) {
    docTally[await upsert(ContentDocument, { key }, { en: doc.en, ko: doc.ko ?? null })]++;
}
report("documents", docTally);

// 3. Collections (order = file order).
for (const [kind, list] of Object.entries(STATIC_ENTRIES)) {
    const t = tally();
    for (const [i, entry] of list.entries()) {
        t[await upsert(ContentEntry, { kind, key: entry.key }, { order: (i + 1) * 10, published: true, en: entry.en, ko: entry.ko ?? null })]++;
    }
    report(kind, t);
}

// 4. Marker: MongoDB is now the source of truth.
if (!DRY) {
    await ContentDocument.updateOne(
        { key: "_meta" },
        { $set: { en: { seededAt: new Date().toISOString(), force: FORCE } }, $setOnInsert: { ko: null } },
        { upsert: true },
    );
}

await mongoose.disconnect();
console.log(DRY ? "Dry run finished." : "Done. On a running server: admin dashboard → “Refresh public site” (or restart).");
