/**
 * One-off migration (2026-12-03): simplify the Members page in MongoDB.
 *   npm run db:simplify-members               apply
 *   npm run db:simplify-members -- --dry-run  show what would change, write nothing
 *
 * The live site reads its content from MongoDB, so editing content/members.js alone does not change
 * the live page. This script brings the `members` document in line with the new files:
 *   - keeps: hero, the President, the closing call to action, and anything edited in the admin
 *   - removes: the 6 dummy officers (`leadership.officers` → []) and the executive committee
 *   - replaces the directory with ONE category, "Founding members" (Mohd. Mahbubar Rahim, MD Shafiul Islam),
 *     with portraits + contact links (content/members.js), EN and KO
 *   - makes sure the portrait media records exist in the library (Mahbubar's photo is new)
 * The live change is a new published version; the version before it is snapshotted too, so it can be
 * restored from Pages → Members page → History.
 *
 * Run it AFTER the new code is deployed: the old code can't render a document without `executive`.
 * Safe to re-run: once the page is simplified (no executive, no officers, one category) it does nothing,
 * so founding members added later in the admin are never overwritten.
 * Afterwards: admin dashboard → "Refresh public site" (the public pages are cached).
 */
import mongoose from "mongoose";
import { STATIC_DOCUMENTS, STATIC_MEDIA } from "../content/sources.js";
import { CONTENT_HISTORY_LIMIT, ContentDocument, ContentVersion, Media } from "../lib/server/models/index.js";

const DRY = process.argv.includes("--dry-run");
const KEY = "members";
const NOTE = "Simplified: President + founding members only";
const OLD_DESCRIPTION = "The office bearers, executive committee and members of the Korea Bangladesh Business & Cultural Club, Dhaka.";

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

const target = STATIC_DOCUMENTS[KEY];
const clone = (v) => (v === undefined ? v : structuredClone(v));

/** Already simplified? (no executive, no officers, a single directory category) */
const isSimplified = (en) => !en?.executive && !(en?.leadership?.officers?.length) && (en?.directory?.categories?.length ?? 0) === 1;

/** { en, ko } → simplified copy, or null when it is already simplified. */
function simplify(en, ko) {
    if (!en || isSimplified(en)) return null;

    const nextEn = clone(en);
    if (nextEn.meta?.description === OLD_DESCRIPTION) nextEn.meta.description = target.en.meta.description;
    if (nextEn.leadership) {
        delete nextEn.leadership.draft;
        nextEn.leadership.officers = [];
    }
    delete nextEn.executive;
    nextEn.directory = clone(target.en.directory);

    let nextKo = clone(ko) ?? null;
    if (nextKo) {
        delete nextKo.executive;
        if (nextKo.leadership) delete nextKo.leadership.officers;
        if (target.ko?.meta?.description && nextKo.meta?.description) nextKo.meta.description = target.ko.meta.description;
        nextKo.directory = clone(target.ko?.directory) ?? undefined;
    }
    return { en: nextEn, ko: nextKo };
}

/** Every media id a document refers to under an `image` key. */
function imageIds(value, out = new Set()) {
    if (Array.isArray(value)) value.forEach((v) => imageIds(v, out));
    else if (value && typeof value === "object") {
        for (const [k, v] of Object.entries(value)) {
            if (k === "image" && typeof v === "string" && v) out.add(v);
            else imageIds(v, out);
        }
    }
    return out;
}

const doc = (await ContentDocument.findOne({ key: KEY }).lean()) ?? fail(`No "${KEY}" document in this database — run npm run db:seed-content first.`);
const live = simplify(doc.en, doc.ko);
const draft = doc.draft ? simplify(doc.draft.en, doc.draft.ko) : null;

if (!live && !draft) {
    console.log("  · members: already simplified — nothing to do.");
} else {
    const was = doc.en;
    console.log(
        `  members (live): ${was.leadership?.officers?.length ?? 0} officers · ${was.executive?.items?.length ?? 0} committee members · ` +
            `${was.directory?.categories?.length ?? 0} directory categories (${(was.directory?.categories ?? []).reduce((n, c) => n + c.items.length, 0)} people)`,
    );
    if (live) {
        const people = live.en.directory.categories.flatMap((c) => c.items.map((m) => m.name));
        console.log(`       → 0 officers · no executive committee · 1 category: ${people.join(", ")}`);
    }

    // Portraits must exist in the media library (the admin picker lists library records only).
    const needed = new Set([...imageIds(live?.en), ...imageIds(draft?.en)]);
    const have = new Set((await Media.find({ key: { $in: [...needed] } }, { key: 1 }).lean()).map((m) => m.key));
    const missing = [...needed].filter((id) => !have.has(id));

    if (!DRY) {
        for (const id of missing) {
            const m = STATIC_MEDIA[id] ?? fail(`Image "${id}" is not in content/media.js.`);
            await Media.create({
                key: m.id,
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

        const now = new Date();
        const set = {};
        if (live) {
            // Keep the pre-edit state restorable (same as the admin's Publish does).
            await ContentVersion.updateOne(
                { key: KEY, version: doc.version },
                {
                    $setOnInsert: {
                        en: doc.en,
                        ko: doc.ko ?? null,
                        publishedAt: doc.publishedAt ?? doc.createdAt ?? now,
                        publishedBy: doc.publishedBy?.name ? doc.publishedBy : { id: null, name: null },
                        note: doc.publishedAt ? null : "Original version",
                    },
                },
                { upsert: true },
            );
            const version = doc.version + 1;
            await ContentVersion.create({ key: KEY, version, en: live.en, ko: live.ko, publishedAt: now, publishedBy: { id: null, name: "Site developer (script)" }, note: NOTE });
            Object.assign(set, { en: live.en, ko: live.ko, version, publishedAt: now, publishedBy: { id: null, name: "Site developer (script)" } });
            const stale = await ContentVersion.find({ key: KEY }, { _id: 1 }).sort({ version: -1 }).skip(CONTENT_HISTORY_LIMIT).lean();
            if (stale.length) await ContentVersion.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
        }
        if (draft) Object.assign(set, { "draft.en": draft.en, "draft.ko": draft.ko });

        const res = await ContentDocument.updateOne({ key: KEY, version: doc.version }, { $set: set, $inc: { draftRev: 1 } });
        if (!res.modifiedCount) fail("The members page was changed while migrating — run the script again.");
    }

    if (missing.length) console.log(`  ✓ media library: ${DRY ? "would add" : "added"} ${missing.join(", ")}`);
    if (live) console.log(`  ✓ members (live): simplified${DRY ? "" : ` · published as v${doc.version + 1}`}`);
    if (draft) console.log("  ✓ members (unpublished draft): simplified");
}

await mongoose.disconnect();
console.log(DRY ? "Dry run finished." : "Done. Admin dashboard → “Refresh public site” (or restart `npm run dev`).");
