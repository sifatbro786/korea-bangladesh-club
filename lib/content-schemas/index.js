import { f } from "./fields";

/**
 * Editable content documents (Phase 2.3). Key = ContentDocument key.
 *   label / description — shown in /admin/pages
 *   path                — public page to open after publishing (null = site-wide)
 *   fields              — schema (see ./fields.js); `t: true` exactly where /content/ko overrides
 *   check / adapter     — optional, see ./fields.js
 * Field order = editor order = the order sections appear on the page.
 */

// ── Shared pieces ───────────────────────────────────────────────────────────────

const link = (label = "Link", opts) =>
    f.group(label, {
        label: f.text("Label", { t: true, required: true, max: 60 }),
        href: f.href("Goes to", { required: true, hint: "A site path like /membership or /about#committee, or a full https:// link." }),
    }, opts);

const linkList = (label, opts) =>
    f.list(label, { label: f.text("Label", { t: true, required: true, max: 60 }), href: f.href("Link", { required: true }) }, { maxItems: 8, itemLabel: "label", itemName: "link", newItem: { label: "", href: "/" }, ...opts });

const meta = () =>
    f.group("Search & sharing", {
        title: f.text("Page title", { t: true, required: true, max: 70, hint: "Browser tab and Google result title (“ — KBBCC” is added automatically)." }),
        description: f.textarea("Description", { t: true, required: true, max: 300, rows: 3, hint: "Shown under the title in Google results — about 150 characters." }),
    });

const label = (text = "Section label") => f.text(text, { t: true, required: true, max: 60, hint: "The small label above the heading." });
const heading = (text = "Heading") => f.text(text, { t: true, required: true, max: 160 });
const titleLines = (text = "Title") => f.lines(text, { t: true, max: 60, maxItems: 3, hint: "Each line is set on its own line in the big heading." });

const pageHero = (opts = {}) =>
    f.group("Page header", {
        label: label(),
        title: titleLines(),
        intro: f.textarea("Intro", { t: true, required: true, max: 400, rows: 3 }),
        ...(opts.image === false ? {} : { image: f.image("Background photo", { required: true }) }),
    });

const ctaBand = () =>
    f.group("Closing call to action", {
        title: heading("Title"),
        body: f.textarea("Text", { t: true, required: true, max: 400, rows: 3 }),
        link: link("Button"),
        image: f.image("Photo", { required: true }),
    });

const titleBody = (opts) => f.list(opts.label, { title: f.text("Title", { t: true, required: true, max: 80 }), body: f.textarea("Text", { t: true, required: true, max: 500, rows: 3 }) }, { itemLabel: "title", newItem: { title: "", body: "" }, ...opts });

const COUNTRY = [
    { value: "kr", label: "South Korea" },
    { value: "bd", label: "Bangladesh" },
];

/** Keys must be unique inside a list (they are used as references / anchors). */
const uniqueKeys = (list, field, path) => {
    const errors = {};
    const seen = new Set();
    (list ?? []).forEach((item, i) => {
        const v = item?.[field];
        if (!v) return;
        if (seen.has(v)) errors[["en", ...path, i, field].join(".")] = "Already used by another item — keys must be unique.";
        seen.add(v);
    });
    return errors;
};

/** Taxonomies are stored as en: [{ key, label }], ko: { key: label }; edited as two aligned lists. */
const taxonomyAdapter = {
    load: ({ en, ko }) => ({ en: { items: en ?? [] }, ko: { items: (en ?? []).map((t) => (ko?.[t.key] ? { label: ko[t.key] } : null)) } }),
    save: ({ en, ko }) => {
        const map = Object.fromEntries(en.items.map((t, i) => [t.key, ko?.items?.[i]?.label]).filter(([, v]) => v));
        return { en: en.items, ko: Object.keys(map).length ? map : null };
    },
};

const taxonomy = (labelText, description, itemName) => ({
    label: labelText,
    description,
    path: null,
    adapter: taxonomyAdapter,
    check: (en) => uniqueKeys(en.items, "key", ["items"]),
    fields: {
        items: f.list(
            labelText,
            {
                key: f.slug("Key", { required: true, hint: "Stored on every item that uses it. Don't change the key of one already in use." }),
                label: f.text("Label", { t: true, required: true, max: 40 }),
            },
            { min: 1, maxItems: 12, itemLabel: "label", itemName, newItem: { key: "", label: "" } },
        ),
    },
});

// ── Documents ───────────────────────────────────────────────────────────────────

export const CONTENT_SCHEMAS = {
    home: {
        label: "Home page",
        description: "Every section of the homepage, top to bottom.",
        path: "/",
        fields: {
            hero: f.group("Hero", {
                title: titleLines("Headline"),
                body: f.textarea("Text", { t: true, required: true, max: 400, rows: 3 }),
                cta: link("Scroll link", { hint: "Usually #intro — scrolls to the next section." }),
                panes: f.list(
                    "Photo panes",
                    {
                        image: f.image("Photo", { required: true }),
                        city: f.text("Country", { t: true, required: true, max: 40 }),
                        coords: f.text("City · coordinates", { t: true, required: true, max: 60 }),
                    },
                    { fixed: true, min: 2, maxItems: 2, itemLabel: "city", hint: "Left = Korea, right = Bangladesh." },
                ),
            }),
            intro: f.group("Introduction", {
                label: label(),
                title: heading(),
                body: f.paragraphs("Paragraphs", { t: true, maxItems: 4 }),
                address: f.text("Address line", { t: true, max: 120 }),
            }),
            pillars: f.group("What we do (three panels)", {
                label: label(),
                title: heading(),
                items: f.list(
                    "Panels",
                    {
                        numeral: f.text("Numeral", { required: true, max: 6, hint: "i, ii, iii" }),
                        title: f.text("Title", { t: true, required: true, max: 40 }),
                        body: f.textarea("Text", { t: true, required: true, max: 500, rows: 3 }),
                        image: f.image("Photo", { required: true }),
                    },
                    { fixed: true, min: 3, maxItems: 3, itemLabel: "title" },
                ),
            }),
            clubhouse: f.group("Clubhouse", {
                label: label(),
                title: heading(),
                image: f.image("Main photo", { required: true }),
                inset: f.group("Small photo", { image: f.image("Photo", { required: true }), caption: f.text("Caption", { t: true, max: 80 }) }),
                spaces: f.list(
                    "Spaces",
                    { name: f.text("Name", { t: true, required: true, max: 60 }), body: f.textarea("Text", { t: true, required: true, max: 300, rows: 2 }) },
                    { min: 1, maxItems: 4, itemLabel: "name", itemName: "space", newItem: { name: "", body: "" } },
                ),
            }),
            events: f.group("What's on", {
                label: label(),
                title: heading(),
                link: link("Link to all events"),
                recentCount: f.number("Past events shown", { min: 0, max: 4, hint: "The next upcoming event is always shown first." }),
            }),
            membership: f.group("Membership band", {
                label: label(),
                title: heading(),
                body: f.textarea("Text", { t: true, required: true, max: 500, rows: 3 }),
                tiers: f.list(
                    "Categories",
                    { name: f.text("Name", { t: true, required: true, max: 40 }), body: f.textarea("Text", { t: true, required: true, max: 200, rows: 2 }) },
                    { min: 1, maxItems: 4, itemLabel: "name", itemName: "category", newItem: { name: "", body: "" } },
                ),
                cta: link("Button"),
                image: f.image("Photo", { required: true }),
            }),
            leadership: f.group("From the President", {
                label: label(),
                quote: f.textarea("Quote", { t: true, required: true, max: 600, rows: 4 }),
                name: f.text("Name", { t: true, required: true, max: 80 }),
                role: f.text("Role", { t: true, required: true, max: 80 }),
                image: f.image("Portrait", { required: true }),
                link: link("Link"),
            }),
            companies: f.group("Member companies", {
                label: label(),
                title: heading(),
                body: f.textarea("Text", { t: true, required: true, max: 400, rows: 3 }),
                link: link("Link"),
                cta: f.group(
                    "Reserved seat card",
                    {
                        label: f.text("Stamp", { t: true, required: true, max: 20 }),
                        title: f.text("Title", { t: true, required: true, max: 60 }),
                        link: link("Link"),
                    },
                    { hint: "The companies themselves are managed in Phase 2.4 (Member companies)." },
                ),
            }),
            moments: f.group("Moments (photo strip)", {
                label: label(),
                title: heading(),
                link: link("Link"),
                images: f.images("Photos", { min: 3, maxItems: 12 }),
            }),
            visit: f.group("Visit", {
                label: label(),
                title: heading(),
                mapLabel: f.text("Map link label", { t: true, required: true, max: 40 }),
                enquiry: f.group("Enquiry box", {
                    title: f.text("Title", { t: true, required: true, max: 80 }),
                    body: f.textarea("Text", { t: true, required: true, max: 400, rows: 3 }),
                    cta: link("Button"),
                }),
            }),
        },
    },

    about: {
        label: "About page",
        description: "Story, values, committee and the closing call to action.",
        path: "/about",
        fields: {
            meta: meta(),
            hero: pageHero(),
            story: f.group("Our story", {
                label: label(),
                title: heading(),
                body: f.paragraphs("Paragraphs", { t: true }),
                image: f.image("Main photo", { required: true }),
                inset: f.group("Small photo", { image: f.image("Photo", { required: true }), caption: f.text("Caption", { t: true, max: 100 }) }),
            }),
            values: f.group("Values", {
                label: label(),
                title: heading(),
                items: titleBody({ label: "Principles", min: 1, maxItems: 8, itemName: "principle" }),
            }),
            committee: f.group("Committee", {
                label: label(),
                title: heading(),
                note: f.textarea("Note", { t: true, max: 300, rows: 2, hint: "Shown while names are still to be confirmed." }),
                members: f.list(
                    "Members",
                    {
                        role: f.text("Role", { t: true, required: true, max: 60 }),
                        name: f.text("Name", { t: true, nullable: true, max: 80, hint: "Empty = “To be confirmed”." }),
                        image: f.image("Portrait"),
                    },
                    { maxItems: 16, itemLabel: "role", itemName: "member", newItem: { role: "", name: null, image: null } },
                ),
            }),
            cta: ctaBand(),
        },
    },

    membership: {
        label: "Membership page",
        description: "Benefits, categories, how to apply, questions and the application form text.",
        path: "/membership",
        check: (en) => uniqueKeys(en.tiers?.items, "key", ["tiers", "items"]),
        fields: {
            meta: meta(),
            hero: pageHero(),
            benefits: f.group("Benefits", { label: label(), title: heading(), items: titleBody({ label: "Benefits", min: 1, maxItems: 9, itemName: "benefit" }) }),
            tiers: f.group("Categories", {
                label: label(),
                title: heading(),
                items: f.list(
                    "Categories",
                    {
                        key: f.slug("Key", { required: true, hint: "Used by the application form." }),
                        name: f.text("Name", { t: true, required: true, max: 40 }),
                        for: f.textarea("Who it's for", { t: true, required: true, max: 200, rows: 2 }),
                        includes: f.lines("Includes", { t: true, max: 100, maxItems: 6 }),
                        fee: f.text("Fee", { t: true, required: true, max: 40, placeholder: "On request" }),
                    },
                    { min: 1, maxItems: 4, itemLabel: "name", itemName: "category", newItem: { key: "", name: "", for: "", includes: [""], fee: "" } },
                ),
            }),
            process: f.group("How to apply", {
                label: label(),
                title: heading(),
                steps: f.list(
                    "Steps",
                    { title: f.text("Title", { t: true, required: true, max: 40 }), body: f.textarea("Text", { t: true, required: true, max: 300, rows: 2 }) },
                    { min: 1, maxItems: 6, itemLabel: "title", itemName: "step", newItem: { title: "", body: "" } },
                ),
            }),
            faq: f.group("Questions", {
                label: label(),
                title: heading(),
                items: f.list(
                    "Questions",
                    { q: f.text("Question", { t: true, required: true, max: 160 }), a: f.textarea("Answer", { t: true, required: true, max: 800, rows: 3 }) },
                    { maxItems: 16, itemLabel: "q", itemName: "question", newItem: { q: "", a: "" } },
                ),
            }),
            form: f.group("Application form", {
                label: label(),
                title: heading(),
                intro: f.textarea("Intro", { t: true, required: true, max: 300, rows: 2 }),
                consent: f.textarea("Consent checkbox text", { t: true, required: true, max: 300, rows: 2 }),
                submitLabel: f.text("Submit button", { t: true, required: true, max: 40 }),
                successTitle: f.text("Success title", { t: true, required: true, max: 120 }),
                successBody: f.textarea("Success text", { t: true, required: true, max: 300, rows: 2 }),
            }),
        },
    },

    members: {
        label: "Members page",
        // SIMPLIFIED (Sifat, 2026-12-03): the page shows only the President and the founding members.
        // Officers, the executive committee and extra directory categories are commented out below —
        // uncomment them (and their data in content/members.js + content/ko/members.js + the page) to bring them back.
        description: "The President and the founding members.",
        path: "/members",
        check: (en) => uniqueKeys(en.directory?.categories, "key", ["directory", "categories"]),
        fields: {
            meta: meta(),
            hero: pageHero(),
            leadership: f.group("Office bearers", {
                label: label(),
                title: heading(),
                term: f.text("Term", { t: true, max: 60, placeholder: "Executive Committee · 2025–2027" }),
                president: f.group("President", {
                    name: f.text("Name", { t: true, required: true, max: 80 }),
                    role: f.text("Role", { t: true, required: true, max: 60 }),
                    org: f.text("Company / title", { t: true, nullable: true, max: 120 }),
                    country: f.select("Country", COUNTRY, { nullable: true }),
                    image: f.image("Portrait", { required: true }),
                    message: f.textarea("Message", { t: true, nullable: true, max: 800, rows: 4, hint: "Only the President's own words. Empty = hidden." }),
                }),
                // Other office bearers — commented out for now.
                // officers: f.list(
                //     "Officers",
                //     {
                //         rank: f.number("Order", { min: 1, max: 99, hint: "Lower = more senior. The page sorts by this." }),
                //         name: f.text("Name", { t: true, required: true, max: 80 }),
                //         role: f.text("Role", { t: true, required: true, max: 60 }),
                //         org: f.text("Company / title", { t: true, max: 120 }),
                //         country: f.select("Country", COUNTRY, { nullable: true }),
                //         image: f.image("Portrait", { required: true }),
                //     },
                //     { maxItems: 16, itemLabel: "name", itemName: "officer", newItem: { rank: 99, name: "", role: "", org: "", country: null, image: "" } },
                // ),
            }),
            // Executive committee — commented out for now.
            // executive: f.group("Executive committee", {
            //     label: label(),
            //     title: heading(),
            //     intro: f.textarea("Intro", { t: true, max: 400, rows: 3 }),
            //     items: f.list(
            //         "Committee members",
            //         {
            //             name: f.text("Name", { t: true, required: true, max: 80 }),
            //             org: f.text("Company / title", { t: true, max: 120 }),
            //             country: f.select("Country", COUNTRY, { nullable: true }),
            //             image: f.image("Portrait"),
            //         },
            //         { maxItems: 24, itemLabel: "name", itemName: "member", newItem: { name: "", org: "", country: null, image: null } },
            //     ),
            // }),
            directory: f.group("Founding members", {
                label: label(),
                title: heading(),
                note: f.textarea("Note", { t: true, max: 300, rows: 2 }),
                // One fixed category ("Founding members"). To allow more categories again (life, corporate, general…),
                // remove `fixed` and raise `maxItems` here.
                categories: f.list(
                    "Group",
                    {
                        key: f.slug("Key", { required: true, hint: "Leave as it is." }),
                        label: f.text("Heading", { t: true, required: true, max: 60 }),
                        items: f.list(
                            "Founding members",
                            {
                                name: f.text("Name", { t: true, required: true, max: 80 }),
                                org: f.text("Company / title", { t: true, max: 120, hint: "e.g. CEO, Brand Cart" }),
                                country: f.select("Country", COUNTRY, { nullable: true }),
                                since: f.number("Member since", { nullable: true, min: 1990, max: 2100, hint: "Leave empty to hide it." }),
                                image: f.image("Portrait"),
                                email: f.email("Email", { hint: "Leave empty to hide it." }),
                                phone: f.phone("Phone", { hint: "Leave empty to hide it. Include the country code, e.g. +880…" }),
                                facebook: f.url("Facebook link", { nullable: true, hint: "Full link starting with https://. Leave empty to hide it." }),
                                linkedin: f.url("LinkedIn link", { nullable: true, hint: "Not everyone has one — leave empty to hide it." }),
                            },
                            {
                                maxItems: 200,
                                itemLabel: "name",
                                itemName: "member",
                                newItem: { name: "", org: "", country: null, since: null, image: null, email: null, phone: null, facebook: null, linkedin: null },
                            },
                        ),
                    },
                    { fixed: true, min: 1, maxItems: 1, itemLabel: "label", itemName: "category", newItem: { key: "", label: "", items: [] } },
                ),
            }),
            cta: ctaBand(),
        },
    },

    contact: {
        label: "Contact page",
        description: "Header, enquiry subjects, form text and the map.",
        path: "/contact",
        check: (en) => uniqueKeys(en.subjects, "value", ["subjects"]),
        fields: {
            meta: meta(),
            hero: pageHero({ image: false }),
            subjects: f.list(
                "Enquiry subjects",
                {
                    value: f.slug("Key", { required: true, hint: "Keep “events”: event pages link to the form with that subject pre-selected." }),
                    label: f.text("Label", { t: true, required: true, max: 60 }),
                },
                { min: 1, maxItems: 10, itemLabel: "label", itemName: "subject", newItem: { value: "", label: "" } },
            ),
            form: f.group("Form", {
                title: heading("Title"),
                consent: f.textarea("Consent checkbox text", { t: true, required: true, max: 300, rows: 2 }),
                submitLabel: f.text("Submit button", { t: true, required: true, max: 40 }),
                successTitle: f.text("Success title", { t: true, required: true, max: 120 }),
                successBody: f.textarea("Success text", { t: true, required: true, max: 300, rows: 2 }),
            }),
            map: f.group("Map", {
                label: label(),
                embedQuery: f.text("Map search", { required: true, max: 160, hint: "The address Google Maps looks up." }),
                loadLabel: f.text("Button", { t: true, required: true, max: 40 }),
                note: f.text("Privacy note", { t: true, required: true, max: 160 }),
            }),
        },
    },

    gallery: {
        label: "Gallery page",
        description: "Header and the photos, with captions and categories.",
        path: "/gallery",
        fields: {
            meta: meta(),
            hero: pageHero({ image: false }),
            items: f.list(
                "Photos",
                {
                    image: f.image("Photo", { required: true }),
                    caption: f.text("Caption", { t: true, required: true, max: 140 }),
                    category: f.slug("Category key", { required: true, hint: "One of the event category keys (Event categories), e.g. business, culture, members." }),
                    event: f.slug("Event (slug)", { nullable: true, hint: "Optional — links the photo to an event page." }),
                },
                { min: 1, maxItems: 120, itemLabel: "caption", itemName: "photo", newItem: { image: "", caption: "", category: "members", event: null } },
            ),
        },
    },

    legal: {
        label: "Privacy & terms",
        description: "The privacy notice and the terms of use. Have the club's legal adviser review changes.",
        path: "/privacy",
        check: (en) => ({ ...uniqueKeys(en.privacy?.sections, "id", ["privacy", "sections"]), ...uniqueKeys(en.terms?.sections, "id", ["terms", "sections"]) }),
        fields: Object.fromEntries(
            [
                ["privacy", "Privacy notice"],
                ["terms", "Terms of use"],
            ].map(([key, text]) => [
                key,
                f.group(text, {
                    title: f.text("Title", { t: true, required: true, max: 80 }),
                    updated: f.text("Last updated", { t: true, required: true, max: 40, placeholder: "17 November 2026" }),
                    intro: f.textarea("Intro", { t: true, required: true, max: 800, rows: 3 }),
                    sections: f.list(
                        "Sections",
                        {
                            id: f.slug("Anchor", { required: true, hint: "Link target, e.g. /privacy#cookies." }),
                            title: f.text("Title", { t: true, required: true, max: 80 }),
                            body: f.paragraphs("Paragraphs", { t: true, max: 2000 }),
                        },
                        { min: 1, maxItems: 20, itemLabel: "title", itemName: "section", newItem: { id: "", title: "", body: [""] } },
                    ),
                }),
            ]),
        ),
    },

    navigation: {
        label: "Navigation",
        description: "Header menu, the header button and the footer link columns.",
        path: "/",
        fields: {
            primary: linkList("Header menu", { min: 1 }),
            cta: f.group("Header button", {
                label: f.text("Label", { t: true, required: true, max: 40 }),
                shortLabel: f.text("Short label", { t: true, required: true, max: 20, hint: "Shown on mid-size screens where the full label doesn't fit." }),
                href: f.href("Link", { required: true }),
            }),
            footer: f.group("Footer", {
                club: linkList("“The Club” column"),
                explore: linkList("“Explore” column"),
                legal: linkList("Legal links", { maxItems: 4 }),
            }),
        },
    },

    site: {
        label: "Site settings",
        description: "Club name, address, map link, contact details and social links — used in the header, footer and contact page.",
        path: null,
        fields: {
            name: f.text("Club name", { required: true, max: 120, hint: "Stays in English on Korean pages (brand)." }),
            shortName: f.text("Short name", { required: true, max: 20 }),
            logo: f.group("Logo", { image: f.image("Emblem", { required: true, hint: "Square, transparent background works best." }) }),
            address: f.group("Address", {
                building: f.text("Building", { required: true, max: 120 }),
                line1: f.text("Floor / plot", { required: true, max: 120 }),
                area: f.text("Area", { required: true, max: 80 }),
                city: f.text("City", { required: true, max: 80 }),
                postcode: f.text("Postcode", { max: 12 }),
                country: f.text("Country", { required: true, max: 80 }),
            }),
            mapUrl: f.url("Google Maps link", { required: true }),
            contact: f.group("Contact", {
                phone: f.phone("Phone", { hint: "Leave empty to hide it on the site." }),
                email: f.email("Email", { hint: "Leave empty to hide it on the site." }),
            }),
            social: f.list(
                "Social links",
                {
                    label: f.text("Network", { required: true, max: 40, placeholder: "Facebook" }),
                    url: f.url("Profile link", { required: true }),
                },
                { maxItems: 8, itemLabel: "label", itemName: "link", newItem: { label: "", url: "" } },
            ),
        },
    },

    eventCategories: taxonomy("Event categories", "The filter tabs on the events and gallery pages. Events and photos refer to these keys.", "category"),
    postTypes: taxonomy("News types", "The filter tabs on the news page (news, notices). Posts refer to these keys.", "type"),
};

export const EDITABLE_KEYS = Object.keys(CONTENT_SCHEMAS);
export const getContentSchema = (key) => CONTENT_SCHEMAS[key] ?? null;

/** Stored { en, ko } → the shape the editor works with. */
export const toForm = (schema, doc) => (schema.adapter ? schema.adapter.load(doc) : { en: doc.en, ko: doc.ko });
