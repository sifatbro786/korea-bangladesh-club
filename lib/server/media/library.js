import "server-only";
import { connectDb } from "../db";
import { Media } from "../models";
import { MediaInputError, mediaKeyFromName, processImage } from "./process";
import { deleteMediaFile, mediaUrl, saveMediaFile } from "./storage";

/** Fields the admin may edit (everything else is derived from the file). */
export const EDITABLE_FIELDS = ["alt", "grade", "objectPosition", "credit"];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Mongo doc → plain object for admin pages / client components. */
export function toAdminMedia(m) {
    return {
        key: m.key,
        src: m.src,
        alt: { en: m.alt?.en ?? "", ko: m.alt?.ko ?? "" },
        width: m.width,
        height: m.height,
        objectPosition: m.objectPosition || "center",
        grade: m.grade,
        source: m.source,
        credit: m.credit ? { name: m.credit.name, url: m.credit.url ?? "" } : null,
        blurDataURL: m.blurDataURL ?? null,
        file: m.file ? { name: m.file.name, bytes: m.file.bytes, format: m.file.format, originalName: m.file.originalName, originalFormat: m.file.originalFormat } : null,
        createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : null,
        updatedAt: m.updatedAt ? new Date(m.updatedAt).toISOString() : null,
    };
}

/**
 * @param {{ q?: string, source?: string, missingAlt?: boolean, page?: number, perPage?: number }} filter
 */
export async function listMedia({ q, source, missingAlt, page = 1, perPage = 48 } = {}) {
    await connectDb();
    const query = {};
    const term = q?.trim().slice(0, 80);
    if (term) {
        const rx = new RegExp(escapeRegex(term), "i");
        query.$or = [{ key: rx }, { "alt.en": rx }, { "alt.ko": rx }, { "file.originalName": rx }, { "credit.name": rx }];
    }
    if (source) query.source = source;
    if (missingAlt) query["alt.en"] = "";

    const total = await Media.countDocuments(query);
    const pages = Math.max(1, Math.ceil(total / perPage));
    const current = Math.min(Math.max(1, page), pages);
    const rows = await Media.find(query)
        .sort({ createdAt: -1, key: 1 })
        .skip((current - 1) * perPage)
        .limit(perPage)
        .lean();
    return { items: rows.map(toAdminMedia), total, page: current, pages };
}

export async function getMediaByKey(key) {
    await connectDb();
    const doc = await Media.findOne({ key }).lean();
    return doc ? toAdminMedia(doc) : null;
}

/**
 * Process + store one uploaded file and create its record.
 * Same file uploaded twice → the existing record is returned (`duplicate: true`).
 * @param {{ file: File, alt?: { en?: string, ko?: string }, userId: string, maxBytes: number }} input
 */
export async function createUpload({ file, alt = {}, userId, maxBytes }) {
    if (!file || typeof file.arrayBuffer !== "function" || !file.size) throw new MediaInputError("Choose an image to upload.");
    if (file.size > maxBytes) throw new MediaInputError(`The file is larger than ${Math.round(maxBytes / 1048576)} MB.`);

    const input = Buffer.from(await file.arrayBuffer());
    const image = await processImage(input);

    await connectDb();
    const existing = await Media.findOne({ "file.sha256": image.sha256 }).lean();
    if (existing) return { media: toAdminMedia(existing), duplicate: true };

    // Generated key; retry once on the (very unlikely) collision.
    for (let attempt = 0; attempt < 2; attempt++) {
        const key = mediaKeyFromName(file.name);
        const name = `${key}.webp`;
        await saveMediaFile(name, image.buffer);
        try {
            const doc = await Media.create({
                key,
                src: mediaUrl(name),
                alt: { en: (alt.en ?? "").trim().slice(0, 500), ko: (alt.ko ?? "").trim().slice(0, 500) },
                width: image.width,
                height: image.height,
                objectPosition: "center",
                grade: "soft",
                source: "upload",
                credit: null,
                blurDataURL: image.blurDataURL,
                file: {
                    name,
                    bytes: image.bytes,
                    format: image.format,
                    originalName: String(file.name || "").slice(0, 255) || null,
                    originalFormat: image.originalFormat,
                    sha256: image.sha256,
                },
                uploadedBy: userId,
                updatedBy: userId,
            });
            return { media: toAdminMedia(doc.toObject()), duplicate: false };
        } catch (error) {
            await deleteMediaFile(name); // never leave an orphan file behind
            if (error?.code !== 11000 || attempt === 1) throw error;
        }
    }
    throw new Error("unreachable");
}

/**
 * @param {string} key
 * @param {{ alt: { en: string, ko: string }, grade: string, objectPosition: string, credit: { name: string, url: string | null } | null }} data
 * @returns {Promise<{ before: object, after: object } | null>}
 */
export async function updateMedia(key, data, userId) {
    await connectDb();
    const before = await Media.findOne({ key }).lean();
    if (!before) return null;
    const after = await Media.findOneAndUpdate(
        { key },
        { $set: { alt: data.alt, grade: data.grade, objectPosition: data.objectPosition, credit: data.credit, updatedBy: userId } },
        { returnDocument: "after", runValidators: true, lean: true },
    );
    const pick = (m) => Object.fromEntries(EDITABLE_FIELDS.map((f) => [f, m[f] ?? null]));
    return { before: pick(before), after: pick(after) };
}

/** Delete the record and (for uploads) the file. Caller must check usage first. */
export async function deleteMedia(key) {
    await connectDb();
    const doc = await Media.findOneAndDelete({ key }).lean();
    if (!doc) return null;
    if (doc.file?.name) {
        try {
            await deleteMediaFile(doc.file.name);
        } catch (error) {
            console.error(`[media] record ${key} deleted but its file could not be removed`, error);
        }
    }
    return toAdminMedia(doc);
}
