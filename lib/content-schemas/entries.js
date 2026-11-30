import { f } from "./fields";

/**
 * Collection items (Phase 2.4): one schema per ContentEntry kind. Same field builders and
 * validation as the page schemas; the entry's key is `keyField` inside `en` (slug / key).
 *   label / itemName  — admin wording
 *   titleField        — shown in lists
 *   ordered           — manual order (companies); otherwise the site sorts by date
 *   path(key)         — public page of one item (null = no page of its own)
 *   newItem()         — starting values for "New"
 */

const SLUG = { required: true, lockAfterCreate: true, hint: "Lowercase words joined by dashes, e.g. winter-session-2027. Becomes part of the page address." };

const BLOCK_TYPES = [
    { value: "p", label: "Paragraph" },
    { value: "h", label: "Sub-heading" },
    { value: "quote", label: "Quote" },
    { value: "list", label: "Bullet list" },
];

/** A post body block must have the content its type needs. */
function checkBlocks(blocks) {
    const errors = {};
    (blocks ?? []).forEach((b, i) => {
        const at = (k) => ["en", "body", i, k].join(".");
        if (b.type === "list" && !(b.items ?? []).some(Boolean)) errors[at("items")] = "Add at least one bullet.";
        if (b.type !== "list" && !b.text) errors[at("text")] = "Write the text for this block.";
    });
    return errors;
}

export const ENTRY_SCHEMAS = {
    events: {
        label: "Events",
        itemName: "event",
        titleField: "title",
        keyField: "slug",
        path: (key) => `/events/${key}`,
        newItem: () => ({
            slug: "",
            status: "upcoming",
            category: "business",
            title: "",
            date: new Date().toISOString().slice(0, 10),
            time: "",
            venue: "KBBCC, Uttar Badda",
            summary: "",
            body: [""],
            image: "",
            images: [],
            rsvp: { label: "Reserve a place", href: "/contact?subject=events" },
        }),
        fields: {
            slug: f.slug("Page address (slug)", SLUG),
            status: f.select(
                "Status",
                [
                    { value: "upcoming", label: "Upcoming" },
                    { value: "past", label: "Past" },
                ],
                { hint: "Set to Past after the event — the site doesn't switch it by date, so pages stay fast." },
            ),
            category: f.slug("Category key", { required: true, hint: "One of the keys in Pages & settings → Event categories (e.g. business, culture, members)." }),
            title: f.text("Title", { t: true, required: true, max: 120 }),
            date: f.date("Date", { required: true }),
            time: f.text("Time", { t: true, required: true, max: 60, placeholder: "6:30 pm – 10:00 pm" }),
            venue: f.text("Venue", { t: true, required: true, max: 120 }),
            summary: f.textarea("Summary", { t: true, required: true, max: 400, rows: 3, hint: "Shown on the events list and the homepage." }),
            body: f.paragraphs("Description", { t: true, maxItems: 12 }),
            image: f.image("Main photo", { required: true }),
            images: f.images("Photos from the event", { maxItems: 24, hint: "Optional gallery shown on the event page (usually for past events)." }),
            rsvp: f.group(
                "Reservation link",
                { label: f.text("Label", { t: true, max: 60 }), href: f.href("Goes to") },
                { optional: true, hint: "Shown on upcoming events. Leave both empty for no button. /contact?subject=<slug> pre-fills the contact form." },
            ),
        },
    },

    posts: {
        label: "News & notices",
        itemName: "post",
        titleField: "title",
        keyField: "slug",
        path: (key) => `/news/${key}`,
        check: (en) => checkBlocks(en.body),
        newItem: () => ({
            slug: "",
            type: "news",
            date: new Date().toISOString().slice(0, 10),
            title: "",
            excerpt: "",
            image: null,
            body: [{ type: "p", text: "" }],
            signedBy: null,
        }),
        fields: {
            slug: f.slug("Page address (slug)", SLUG),
            type: f.slug("Type key", { required: true, hint: "One of the keys in Pages & settings → News types (news, notice)." }),
            date: f.date("Date", { required: true }),
            title: f.text("Title", { t: true, required: true, max: 140 }),
            excerpt: f.textarea("Excerpt", { t: true, required: true, max: 300, rows: 2, hint: "One or two sentences for the news list." }),
            image: f.image("Photo", { hint: "Optional — notices usually have none." }),
            body: f.list(
                "Body",
                {
                    type: f.select("Block", BLOCK_TYPES),
                    text: f.textarea("Text", { t: true, max: 3000, rows: 4, showIf: { field: "type", in: ["p", "h", "quote"] } }),
                    by: f.text("Quote by", { t: true, nullable: true, max: 120, showIf: { field: "type", in: ["quote"] } }),
                    items: f.lines("Bullets", { t: true, max: 300, maxItems: 20, min: 0, showIf: { field: "type", in: ["list"] } }),
                },
                { min: 1, maxItems: 40, itemLabel: "text", itemName: "block", newItem: { type: "p", text: "" } },
            ),
            signedBy: f.text("Signed by", { t: true, nullable: true, max: 120, hint: "For notices, e.g. “General Secretary, KBBCC”." }),
        },
    },

    companies: {
        label: "Member companies",
        itemName: "company",
        titleField: "name",
        keyField: "key",
        ordered: true,
        path: () => null,
        newItem: () => ({ key: "", name: "", logo: null, url: null }),
        fields: {
            key: f.slug("Key", { ...SLUG, hint: "Short id, e.g. str-solutions. Can't be changed later." }),
            name: f.text("Company name", { required: true, max: 120, hint: "Brand name — shown in English on Korean pages too." }),
            logo: f.image("Logo", { hint: "Transparent PNG in the company's own colours. Empty = the name is set as a wordmark." }),
            url: f.url("Website", { nullable: true, hint: "Only a verified official website." }),
        },
    },
};

export const ENTRY_KINDS = Object.keys(ENTRY_SCHEMAS);
export const getEntrySchema = (kind) => ENTRY_SCHEMAS[kind] ?? null;
