import "server-only";
import { z } from "zod";
import { hasTranslatable } from "@/lib/content-schemas/fields";
import { MEDIA_KEY_PATTERN } from "./models/Media";

/**
 * Content schema (lib/content-schemas) → zod, for the editor's Server Actions.
 *
 * English: every described field is validated; undescribed keys are kept (z.looseObject),
 *          so markers like `draft: true` survive a save.
 * Korean:  only translatable fields may be set. A described non-translatable field
 *          (an href, an image…) in `ko` is rejected — Korean must never override links or media.
 * Then a whole-document safety walk: every href is a safe link, every media reference exists.
 */

const ANCHOR = /^#[A-Za-z][A-Za-z0-9\-_]*$/;
const INTERNAL_HREF = /^\/(?!\/)[A-Za-z0-9\-._~/%]*(\?[A-Za-z0-9\-._~=&%]*)?(#[A-Za-z0-9\-._~]*)?$/;
const PHONE = /^\+?[0-9 ()\-./]{5,40}$/;

const isHttpUrl = (v) => {
    try {
        const u = new URL(v);
        return (u.protocol === "https:" || u.protocol === "http:") && Boolean(u.hostname);
    } catch {
        return false;
    }
};
export const isSafeHref = (v) => typeof v === "string" && (INTERNAL_HREF.test(v) || ANCHOR.test(v) || (isHttpUrl(v) && v.startsWith("https://")) || /^mailto:[^\s]+$/.test(v) || /^tel:\+?[0-9]+$/.test(v));

const REQUIRED = "This is required.";

/** Optional string fields: "" stays "" unless nullable (then null). */
function stringField(def, check, message) {
    let s = z.string().trim().max(def.max ?? 500, `Keep it under ${def.max ?? 500} characters.`);
    if (check) s = s.refine((v) => v === "" || check(v), message);
    if (def.required) return s.min(1, REQUIRED);
    if (def.nullable) return z.union([z.null(), s]).optional().transform((v) => (v ? v : null));
    return s.optional();
}

function enField(def) {
    switch (def.type) {
        case "text":
        case "textarea":
            return def.pattern ? stringField(def, (v) => new RegExp(def.pattern).test(v), def.patternMessage ?? "Invalid format.") : stringField(def);
        case "url":
            return stringField(def, isHttpUrl, "Enter a full link starting with https://");
        case "href":
            return stringField(def, isSafeHref, "Use a site path like /about or a full https:// link.");
        case "email":
            return stringField(def, (v) => z.email().safeParse(v).success, "Enter a valid email address.");
        case "phone":
            return stringField(def, (v) => PHONE.test(v), "Use digits, spaces and + ( ) - only.");
        case "date":
            return stringField(def, (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Pick a date.");
        case "lines":
            return z
                .array(z.string().trim().max(def.max, `Keep each ${def.multiline ? "paragraph" : "line"} under ${def.max} characters.`))
                .transform((lines) => lines.filter(Boolean))
                .pipe(z.array(z.string()).min(def.min ?? 1, REQUIRED).max(def.maxItems, `At most ${def.maxItems} lines.`));
        case "number": {
            let n = z.number({ error: "Enter a number." }).finite();
            if (def.min !== undefined) n = n.min(def.min, `At least ${def.min}.`);
            if (def.max !== undefined) n = n.max(def.max, `At most ${def.max}.`);
            return def.nullable ? n.nullable().optional().transform((v) => v ?? null) : n;
        }
        case "boolean":
            return z.boolean();
        case "select": {
            const e = z.enum(def.options.map((o) => o.value), { error: "Choose one of the options." });
            return def.nullable ? z.union([z.null(), z.literal(""), e]).optional().transform((v) => v || null) : e;
        }
        case "image": {
            const id = z.string().regex(MEDIA_KEY_PATTERN, "Choose an image from the library.");
            return def.required ? id : z.union([z.null(), z.literal(""), id]).optional().transform((v) => v || null);
        }
        case "images":
            return z
                .array(z.string().regex(MEDIA_KEY_PATTERN))
                .min(def.min ?? 0, `Choose at least ${def.min} image(s).`)
                .max(def.maxItems, `At most ${def.maxItems} images.`);
        case "group":
            return def.optional
                ? z.preprocess((v) => (isEmptyValue(v) ? null : v), z.union([z.null(), enObject(def.fields)])).optional()
                : enObject(def.fields);
        case "list":
            return z
                .array(enObject(def.fields))
                .min(def.min ?? 0, `Add at least ${def.min}.`)
                .max(def.maxItems, `At most ${def.maxItems} items.`);
        default:
            throw new Error(`[content-validation] Unknown field type "${def.type}"`);
    }
}

/** Only empty strings / nulls / empty arrays inside (an optional group left blank). */
const isEmptyValue = (v) =>
    v === null || v === undefined || v === "" || (Array.isArray(v) ? v.every(isEmptyValue) : typeof v === "object" ? Object.values(v).every(isEmptyValue) : false);

const enObject = (fields) => z.looseObject(Object.fromEntries(Object.entries(fields).map(([k, d]) => [k, enField(d)])));

/** Present in `ko` = error; absent = fine. */
const FORBIDDEN = z.never({ error: "This field can't be translated." }).optional();

/** Korean: translatable fields optional; described non-translatable fields forbidden; unknown keys kept. */
function koField(def) {
    switch (def.type) {
        case "text":
        case "textarea":
            return z.string().trim().max(def.max ?? 500, `Keep it under ${def.max ?? 500} characters.`).nullish();
        case "date":
            return FORBIDDEN;
        case "lines":
            return z.array(z.string().trim().max(def.max).nullable()).max(def.maxItems).nullish();
        case "group":
            return koObject(def.fields).nullish();
        case "list":
            return z.array(koObject(def.fields).nullable()).max(def.maxItems).nullish();
        default:
            return FORBIDDEN;
    }
}

const koObject = (fields) =>
    z.looseObject(
        Object.fromEntries(
            Object.entries(fields).map(([k, d]) => [k, d.type === "group" || d.type === "list" ? (hasTranslatable(d) ? koField(d) : FORBIDDEN) : d.t ? koField(d) : FORBIDDEN]),
        ),
    );

/** Drop empty strings / nulls / empty objects; keep array positions (Korean merges by index). */
export function pruneOverrides(value) {
    if (Array.isArray(value)) {
        const items = value.map((v) => pruneOverrides(v) ?? null);
        while (items.length && items.at(-1) === null) items.pop();
        return items.length ? items : undefined;
    }
    if (value && typeof value === "object") {
        const entries = Object.entries(value)
            .map(([k, v]) => [k, pruneOverrides(v)])
            .filter(([, v]) => v !== undefined);
        return entries.length ? Object.fromEntries(entries) : undefined;
    }
    if (value === null || value === "") return undefined;
    return value;
}

/** Collect media ids + hrefs anywhere in a value (described or not). */
function walkRefs(value, path, out) {
    if (Array.isArray(value)) return value.forEach((v, i) => walkRefs(v, [...path, i], out));
    if (!value || typeof value !== "object") return;
    for (const [k, v] of Object.entries(value)) {
        if ((k === "image" || k === "logo") && typeof v === "string" && v) out.media.push({ id: v, path: [...path, k] });
        else if (k === "images" && Array.isArray(v)) v.forEach((id, i) => typeof id === "string" && out.media.push({ id, path: [...path, k, i] }));
        else if (k === "href" && typeof v === "string") out.hrefs.push({ href: v, path: [...path, k] });
        else walkRefs(v, [...path, k], out);
    }
}

/** zod issues → { "en.primary.2.label": "message" } (first message per path). */
function collectIssues(prefix, error, into) {
    for (const issue of error.issues) {
        const key = [prefix, ...issue.path].join(".");
        into[key] ??= issue.message;
    }
}

const MAX_JSON_BYTES = 300_000;

/**
 * Validate an editor payload for `schema`.
 * @param {{ fields: object }} schema
 * @param {{ en: unknown, ko: unknown }} payload
 * @param {(ids: string[]) => Promise<Set<string>>} existingMedia  resolves which ids exist
 * @returns {Promise<{ ok: true, en: object, ko: object | null } | { ok: false, fieldErrors: Record<string, string>, error?: string }>}
 */
export async function validateContent(schema, payload, existingMedia) {
    if (JSON.stringify(payload ?? null).length > MAX_JSON_BYTES) return { ok: false, fieldErrors: {}, error: "This document is too large to save." };

    const fieldErrors = {};
    const en = enObject(schema.fields).safeParse(payload?.en);
    const ko = koObject(schema.fields).nullish().safeParse(payload?.ko ?? null);
    if (!en.success) collectIssues("en", en.error, fieldErrors);
    if (!ko.success) collectIssues("ko", ko.error, fieldErrors);
    if (!en.success || !ko.success) return { ok: false, fieldErrors };
    Object.assign(fieldErrors, schema.check?.(en.data) ?? {});

    const koClean = pruneOverrides(ko.data) ?? null;

    const refs = { media: [], hrefs: [] };
    walkRefs(en.data, ["en"], refs);
    walkRefs(koClean, ["ko"], refs);
    for (const { href, path } of refs.hrefs) if (!isSafeHref(href)) fieldErrors[path.join(".")] ??= "Use a site path like /about or a full https:// link.";
    const ids = [...new Set(refs.media.map((m) => m.id))];
    const found = ids.length ? await existingMedia(ids) : new Set();
    for (const { id, path } of refs.media) if (!found.has(id)) fieldErrors[path.join(".")] ??= `Image “${id}” is not in the media library.`;

    if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
    return { ok: true, en: en.data, ko: koClean };
}
