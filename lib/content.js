import "server-only";
import { DEFAULT_LOCALE } from "@/lib/i18n/config";
import { deepMerge, getLocale } from "@/lib/i18n/server";
import { loadDocument, loadEntries, loadMediaMap } from "@/lib/server/content-store";

/**
 * Content access layer.
 *
 * Every component reads content through these async functions — never by importing
 * `/content/*` directly. Phase 2.2: the raw data now comes from MongoDB through
 * lib/server/content-store.js (`"use cache"` + `cacheTag`, static files as fallback);
 * the shapes returned here are unchanged, so no component changed.
 *
 * Locale: every getter takes an optional `locale`; when omitted it is read from the `[locale]`
 * root segment (next/root-params). Route handlers (sitemap) must pass it explicitly.
 * Korean copy is stored as partial overrides (`ko`) merged over English (missing → English).
 */

/** Content document `key`, with the locale's overrides merged over the English base. */
async function localize(key, locale) {
    locale ??= await getLocale();
    const doc = await loadDocument(key);
    if (locale === DEFAULT_LOCALE) return doc.en;
    return deepMerge(doc.en, doc[locale] ?? undefined);
}

/**
 * @typedef {Object} Media
 * @property {string} id
 * @property {string} src            Local path (/images/...) or absolute https URL
 * @property {string} alt            Required, descriptive — empty only for pure decoration
 * @property {number} width          Intrinsic width (prevents CLS)
 * @property {number} height         Intrinsic height
 * @property {string} [objectPosition] CSS object-position (focal point)
 * @property {"club"|"soft"|"none"} grade  Photo grade treatment (see DESIGN.md)
 * @property {"club"|"unsplash"|"pexels"|"upload"} source
 * @property {{ name: string, url: string } | null} credit
 * @property {string} [blurDataURL]
 */

/**
 * @typedef {Object} SiteSettings
 * @property {string} name
 * @property {string} shortName
 * @property {{ image: Media } | null} logo
 * @property {{ building: string, line1: string, area: string, city: string, postcode: string, country: string }} address
 * @property {string} mapUrl
 * @property {{ phone: string | null, email: string | null }} contact
 * @property {{ label: string, url: string }[]} social
 */

/** @returns {Promise<SiteSettings>} */
export async function getSiteSettings(locale) {
    locale ??= await getLocale();
    return resolveMedia(await localize("site", locale), locale);
}

/**
 * @param {string} id
 * @returns {Promise<Media>}
 */
export async function getMedia(id, locale = DEFAULT_LOCALE) {
    const item = (await loadMediaMap())[id];
    if (!item) {
        throw new Error(`[content] Unknown media id: "${id}"`);
    }
    const { altKo, ...record } = item;
    return locale === "ko" && altKo ? { ...record, alt: altKo } : record;
}

/**
 * @param {string[]} ids
 * @returns {Promise<Media[]>}
 */
export async function getMediaList(ids, locale) {
    return Promise.all(ids.map((id) => getMedia(id, locale)));
}

/** Primary + footer navigation. */
export async function getNavigation(locale) {
    return localize("navigation", locale);
}

/**
 * Replace media ids with Media records: any `image` (string) or `images` (string[])
 * field, at any depth. Unknown ids throw — a broken reference should fail the build.
 */
async function resolveMedia(value, locale) {
    if (Array.isArray(value)) return Promise.all(value.map((v) => resolveMedia(v, locale)));
    if (!value || typeof value !== "object") return value;

    const entries = await Promise.all(
        Object.entries(value).map(async ([key, v]) => {
            if (key === "image" && typeof v === "string") return [key, await getMedia(v, locale)];
            if (key === "images" && Array.isArray(v)) return [key, await getMediaList(v, locale)];
            return [key, await resolveMedia(v, locale)];
        }),
    );
    return Object.fromEntries(entries);
}

/** Homepage content with media resolved. */
export async function getHomePage(locale) {
    locale ??= await getLocale();
    return resolveMedia(await localize("home", locale), locale);
}

/**
 * Member companies (homepage board). Logos are optional media ids; names stay English on every locale.
 * Stored as the `companies` collection (ContentEntry kind "companies"); CRUD arrives in Phase 2.4.
 */
export async function getCompanies(locale) {
    locale ??= await getLocale();
    const companies = await loadEntries("companies");
    return Promise.all(companies.map(async ({ en: c }) => ({ ...c, logo: c.logo ? await getMedia(c.logo, locale) : null })));
}

/** About page content with media resolved. */
export async function getAboutPage(locale) {
    locale ??= await getLocale();
    return resolveMedia(await localize("about", locale), locale);
}

/** Membership page content with media resolved. */
export async function getMembershipPage(locale) {
    locale ??= await getLocale();
    return resolveMedia(await localize("membership", locale), locale);
}

/** Members page (President, founding members; officers / committee when enabled) with media resolved. Phase 2: `members` collection. */
export async function getMembersPage(locale) {
    locale ??= await getLocale();
    const data = await resolveMedia(await localize("members", locale), locale);
    // `officers` is optional: the page currently shows only the President (officers are commented out).
    const officers = (data.leadership.officers ?? []).toSorted((a, b) => a.rank - b.rank);
    return { ...data, leadership: { ...data.leadership, officers } };
}

// ── Dates ──────────────────────────────────────────────────────────────────────
// Labels are formatted from the ISO `date` per locale, so translations never carry dates.
// UTC on purpose: "2026-12-12" is a calendar date, not an instant.
const fmt = (locale, opts) => new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-GB", { timeZone: "UTC", ...opts });

/** { day, month, weekday, short, full } — en: "12" "December 2026" "Saturday" · ko: "12" "2026년 12월" "토요일". */
function eventDateLabel(iso, locale) {
    const d = new Date(`${iso}T00:00:00Z`);
    return {
        day: fmt(locale, { day: "2-digit" }).format(d).replace(/\D/g, ""),
        month: fmt(locale, { month: "long", year: "numeric" }).format(d),
        weekday: fmt(locale, { weekday: "long" }).format(d),
        short: fmt(locale, { day: "numeric", month: "long", year: "numeric" }).format(d),
        full: fmt(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d),
    };
}

const postDateLabel = (iso, locale) => fmt(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T00:00:00Z`));

// ── Collections (events, posts) ────────────────────────────────────────────────
// Korean overrides for collections live on each entry (`ko`), so the admin can reorder freely.

/** Taxonomy document (en: [{ key, label }], ko: { key: label }) with labels in `locale`. */
async function taxonomy(key, locale) {
    const doc = await loadDocument(key);
    const labels = locale === DEFAULT_LOCALE ? undefined : doc[locale];
    return doc.en.map((t) => ({ ...t, label: labels?.[t.key] ?? t.label }));
}

/** Entry's English data with the locale's overrides merged in. */
const localizeEntry = (entry, locale) => (locale === DEFAULT_LOCALE ? entry.en : deepMerge(entry.en, entry[locale] ?? undefined));

/** Event categories (filter tabs). */
export async function getEventCategories(locale) {
    locale ??= await getLocale();
    return taxonomy("eventCategories", locale);
}

function localizeEvent(entry, locale, categories) {
    const e = entry.en;
    const merged = localizeEntry(entry, locale);
    return {
        ...merged,
        dateLabel: eventDateLabel(e.date, locale),
        categoryLabel: categories.find((c) => c.key === e.category)?.label ?? e.category,
    };
}

/**
 * Events, newest first within each status. Upcoming are sorted soonest first.
 * @param {{ status?: "upcoming" | "past", locale?: string }} [filter]
 */
export async function getEvents({ status, locale } = {}) {
    locale ??= await getLocale();
    const [categories, events] = await Promise.all([getEventCategories(locale), loadEntries("events")]);
    const list = status ? events.filter((e) => e.en.status === status) : events;
    const sorted = list.toSorted(({ en: a }, { en: b }) =>
        a.status === "upcoming" && b.status === "upcoming" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date),
    );
    return resolveMedia(sorted.map((e) => localizeEvent(e, locale, categories)), locale);
}

/** @param {string} slug */
export async function getEvent(slug, locale) {
    locale ??= await getLocale();
    const event = (await loadEntries("events")).find((e) => e.key === slug);
    if (!event) return null;
    return resolveMedia(localizeEvent(event, locale, await getEventCategories(locale)), locale);
}

/** Slugs for generateStaticParams. */
export async function getEventSlugs() {
    return (await loadEntries("events")).map((e) => e.key);
}

/** Gallery page with media resolved and category labels attached. */
export async function getGallery(locale) {
    locale ??= await getLocale();
    const [data, categories] = await Promise.all([resolveMedia(await localize("gallery", locale), locale), getEventCategories(locale)]);
    return {
        ...data,
        items: data.items.map((item) => ({ ...item, categoryLabel: categories.find((c) => c.key === item.category)?.label ?? item.category })),
    };
}

/** Every stock-photo credit (Unsplash, Pexels) used anywhere on the site (for the gallery credits list). */
export async function getPhotoCredits(locale) {
    locale ??= await getLocale();
    const seen = new Map();
    for (const m of Object.values(await loadMediaMap())) {
        if ((m.source === "unsplash" || m.source === "pexels") && m.credit) {
            seen.set(m.credit.url, { ...m.credit, alt: locale === "ko" && m.altKo ? m.altKo : m.alt });
        }
    }
    return [...seen.values()];
}

export async function getPostTypes(locale) {
    locale ??= await getLocale();
    return taxonomy("postTypes", locale);
}

function localizePost(entry, locale, types) {
    const p = entry.en;
    const merged = localizeEntry(entry, locale);
    return {
        ...merged,
        dateLabel: postDateLabel(p.date, locale),
        typeLabel: types.find((t) => t.key === p.type)?.label ?? p.type,
    };
}

/** News & notices, newest first. */
export async function getPosts({ type, locale } = {}) {
    locale ??= await getLocale();
    const [types, posts] = await Promise.all([getPostTypes(locale), loadEntries("posts")]);
    const list = (type ? posts.filter((p) => p.en.type === type) : posts)
        .toSorted((a, b) => b.en.date.localeCompare(a.en.date))
        .map((p) => localizePost(p, locale, types));
    return resolveMedia(list, locale);
}

/** @param {string} slug */
export async function getPost(slug, locale) {
    locale ??= await getLocale();
    const post = (await loadEntries("posts")).find((p) => p.key === slug);
    return post ? resolveMedia(localizePost(post, locale, await getPostTypes(locale)), locale) : null;
}

export async function getPostSlugs() {
    return (await loadEntries("posts")).map((p) => p.key);
}

export async function getContactPage(locale) {
    return localize("contact", locale);
}

/** @param {"privacy" | "terms"} key */
export async function getLegalPage(key, locale) {
    return (await localize("legal", locale))[key];
}
