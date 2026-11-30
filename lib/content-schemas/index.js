import { f } from "./fields";

/**
 * Editable content documents (Phase 2.3). Key = ContentDocument key.
 *   label / description — shown in /admin/pages
 *   path                — public page to open after publishing (null = site-wide)
 *   fields              — schema (see ./fields.js)
 * A document without an entry here is not editable yet.
 */

const link = (opts) => ({
    label: f.text("Label", { t: true, required: true, max: 60 }),
    href: f.href("Link", { required: true }),
    ...opts,
});

export const CONTENT_SCHEMAS = {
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
                { maxItems: 8, itemLabel: "label", newItem: { label: "", url: "" } },
            ),
        },
    },

    navigation: {
        label: "Navigation",
        description: "Header menu, the header button and the footer link columns.",
        path: "/",
        fields: {
            primary: f.list("Header menu", link(), { min: 1, maxItems: 8, itemLabel: "label", newItem: { label: "", href: "/" } }),
            cta: f.group("Header button", {
                label: f.text("Label", { t: true, required: true, max: 40 }),
                shortLabel: f.text("Short label", { t: true, required: true, max: 20, hint: "Shown on mid-size screens where the full label doesn't fit." }),
                href: f.href("Link", { required: true }),
            }),
            footer: f.group("Footer", {
                club: f.list("“The Club” column", link(), { maxItems: 8, itemLabel: "label", newItem: { label: "", href: "/" } }),
                explore: f.list("“Explore” column", link(), { maxItems: 8, itemLabel: "label", newItem: { label: "", href: "/" } }),
                legal: f.list("Legal links", link(), { maxItems: 4, itemLabel: "label", newItem: { label: "", href: "/" } }),
            }),
        },
    },
};

export const EDITABLE_KEYS = Object.keys(CONTENT_SCHEMAS);
export const getContentSchema = (key) => CONTENT_SCHEMAS[key] ?? null;
