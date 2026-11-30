import "server-only";
import { DOCUMENT_LABELS, ENTRY_LABELS } from "@/content/sources";
import { readAllContent } from "../content-store";

/** Fields that hold media ids anywhere in a content document. */
const SINGLE = new Set(["image", "logo"]);
const MULTI = new Set(["images"]);

/**
 * Where is each media id used? Walks every content document + collection item (English and
 * Korean overrides) and records the path of every `image` / `images[]` / `logo` reference.
 * @returns {Promise<Map<string, { label: string, path: string }[]>>}
 */
export async function buildMediaUsageIndex() {
    const { documents, entries } = await readAllContent();
    const index = new Map();
    const add = (id, label, path) => {
        if (typeof id !== "string" || !id) return;
        const list = index.get(id) ?? [];
        if (!list.some((u) => u.label === label && u.path === path)) list.push({ label, path });
        index.set(id, list);
    };

    const walk = (value, label, path) => {
        if (Array.isArray(value)) {
            value.forEach((v, i) => walk(v, label, [...path, String(i + 1)]));
            return;
        }
        if (!value || typeof value !== "object") return;
        for (const [key, v] of Object.entries(value)) {
            if (SINGLE.has(key) && typeof v === "string") add(v, label, [...path, key].join(" › "));
            else if (MULTI.has(key) && Array.isArray(v)) v.forEach((id, i) => add(id, label, [...path, key, String(i + 1)].join(" › ")));
            else walk(v, label, [...path, key]);
        }
    };

    for (const doc of documents) {
        const label = DOCUMENT_LABELS[doc.key] ?? doc.key;
        walk(doc.en, label, []);
        walk(doc.ko, `${label} (Korean)`, []);
        // Unpublished drafts count too: deleting an image a draft uses would break its publish.
        if (doc.draft) {
            walk(doc.draft.en, `${label} (draft)`, []);
            walk(doc.draft.ko, `${label} (draft, Korean)`, []);
        }
    }
    for (const entry of entries) {
        const name = entry.en?.title ?? entry.en?.name ?? entry.key;
        const label = `${ENTRY_LABELS[entry.kind] ?? entry.kind}: ${name}`;
        walk(entry.en, label, []);
        walk(entry.ko, `${label} (Korean)`, []);
    }
    return index;
}
