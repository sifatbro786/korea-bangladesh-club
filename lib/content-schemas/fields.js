/**
 * Field builders for the schema-driven content editor (Phase 2.3).
 *
 * One schema per content document describes what the admin can edit. The SAME schema drives:
 *   - the editor UI (components/admin/content/*, client),
 *   - server validation (lib/server/content-validation.js → zod),
 * so a field can never be editable without being validated.
 *
 * Options shared by every field:
 *   t         translatable — shown on the Korean tab (stored as a partial override in `ko`)
 *   required  must not be empty (English)
 *   hint      help text under the field
 *   pattern   (text) regex source the value must match, with patternMessage
 *   showIf    { field, in: [...] } — only shown when a sibling field has one of these values
 *   lockAfterCreate  (collection key) editable only while creating the item
 * Keys that a document holds but its schema doesn't describe (e.g. `draft: true` markers)
 * are kept untouched on save.
 *
 * Document-level options (lib/content-schemas/index.js):
 *   check(en)  → { "en.path": "message" } extra cross-field rules (e.g. unique keys)
 *   adapter    { load({ en, ko }) → form, save(form) → { en, ko } } when the stored shape differs
 *              from the form shape (taxonomies store `ko` as a key → label map).
 *
 * Client-safe: no server imports here.
 */

const field = (type, label, opts = {}) => ({ type, label, ...opts });

export const f = {
    /** Single line. opts: max (default 160), nullable (empty → null), placeholder */
    text: (label, opts) => field("text", label, { max: 160, ...opts }),
    /** Multi-line plain text (paragraph). opts: max (default 1200), rows */
    textarea: (label, opts) => field("textarea", label, { max: 1200, rows: 4, ...opts }),
    /** Array of short strings shown as stacked lines (e.g. a two-line title). opts: min, maxItems */
    lines: (label, opts) => field("lines", label, { max: 120, min: 1, maxItems: 4, ...opts }),
    /** Array of paragraphs (string[]), each a textarea. */
    paragraphs: (label, opts) => field("lines", label, { max: 1500, min: 1, maxItems: 8, multiline: true, itemName: "paragraph", ...opts }),
    /** Short machine key (lowercase letters, digits, dashes) — used in URLs/anchors/references. */
    slug: (label, opts) => field("text", label, { max: 60, pattern: "^[a-z0-9]+(-[a-z0-9]+)*$", patternMessage: "Lowercase letters, digits and dashes only.", ...opts }),
    /** Absolute http(s) URL. opts: nullable */
    url: (label, opts) => field("url", label, { max: 500, ...opts }),
    /** Site link: "/path", "/path#anchor" or an absolute https URL. */
    href: (label, opts) => field("href", label, { max: 300, ...opts }),
    /** Calendar date "YYYY-MM-DD" (a date, not an instant — formatted per locale on the site). */
    date: (label, opts) => field("date", label, { max: 10, ...opts }),
    email: (label, opts) => field("email", label, { max: 254, nullable: true, ...opts }),
    phone: (label, opts) => field("phone", label, { max: 40, nullable: true, ...opts }),
    /** opts: nullable (empty → null), min, max */
    number: (label, opts) => field("number", label, opts),
    boolean: (label, opts) => field("boolean", label, opts),
    /** opts.options: [{ value, label }]; opts.nullable adds an empty choice stored as null */
    select: (label, options, opts) => field("select", label, { options, ...opts }),
    /** Media id from the library (media picker). */
    image: (label, opts) => field("image", label, opts),
    /** Ordered media ids. opts: min, maxItems */
    images: (label, opts) => field("images", label, { maxItems: 24, ...opts }),
    /** Nested object. opts.optional: stored as null when every field in it is empty. */
    group: (label, fields, opts) => field("group", label, { fields, ...opts }),
    /**
     * Ordered list of objects. opts: min, maxItems, itemLabel (field key used as the row title),
     * newItem (template for "Add"), fixed (no add/remove/reorder — e.g. a set of exactly 3 pillars)
     */
    list: (label, fields, opts) => field("list", label, { fields, min: 0, maxItems: 30, ...opts }),
};

/** Does this field (or anything inside it) have translatable text? */
export function hasTranslatable(def) {
    if (def.type === "group" || def.type === "list") return Object.values(def.fields).some(hasTranslatable);
    return Boolean(def.t);
}

/** Is a field visible given its sibling values (showIf)? */
export const isShown = (def, siblings) => !def.showIf || def.showIf.in.includes(siblings?.[def.showIf.field]);

/** Empty value for a new list item / missing field. */
export function emptyValue(def) {
    switch (def.type) {
        case "group":
            return Object.fromEntries(Object.entries(def.fields).map(([k, d]) => [k, emptyValue(d)]));
        case "list":
        case "images":
            return [];
        case "lines":
            return [""];
        case "boolean":
            return false;
        case "number":
            return def.nullable ? null : 0;
        case "select":
            return def.nullable ? null : (def.options[0]?.value ?? "");
        default:
            return def.nullable ? null : "";
    }
}
