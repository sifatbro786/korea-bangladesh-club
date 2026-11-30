// The static content files, grouped the way MongoDB stores them (Phase 2.2).
// Used by lib/server/content-store.js (fallback when MongoDB is unreachable or not seeded yet)
// and by scripts/content-seed.mjs (first import into MongoDB). Components never import this.

import { about } from "./about";
import { companies } from "./companies";
import { contact } from "./contact";
import { eventCategories, events } from "./events";
import { gallery } from "./gallery";
import { home } from "./home";
import { legal } from "./legal";
import { media } from "./media";
import { members } from "./members";
import { membership } from "./membership";
import { navigation } from "./navigation";
import { postTypes, posts } from "./news";
import { site } from "./site";
import { ko } from "./ko";
import { mediaAltKo } from "./ko/media";

/** Labels shown in the admin (usage lists, dashboard). */
export const DOCUMENT_LABELS = {
    site: "Site settings",
    navigation: "Navigation",
    home: "Home page",
    about: "About page",
    membership: "Membership page",
    members: "Members page",
    contact: "Contact page",
    gallery: "Gallery page",
    legal: "Privacy & terms",
    eventCategories: "Event categories",
    postTypes: "News types",
};

export const ENTRY_LABELS = { events: "Event", posts: "News post", companies: "Member company" };

/** Singleton documents: key → { en, ko } (ko = partial overrides, or a key→label map for taxonomies). */
export const STATIC_DOCUMENTS = {
    site: { en: site, ko: null },
    navigation: { en: navigation, ko: ko.navigation ?? null },
    home: { en: home, ko: ko.home ?? null },
    about: { en: about, ko: ko.about ?? null },
    membership: { en: membership, ko: ko.membership ?? null },
    members: { en: members, ko: ko.members ?? null },
    contact: { en: contact, ko: ko.contact ?? null },
    gallery: { en: gallery, ko: ko.gallery ?? null },
    legal: { en: legal, ko: ko.legal ?? null },
    eventCategories: { en: eventCategories, ko: ko.eventCategories ?? null },
    postTypes: { en: postTypes, ko: ko.postTypes ?? null },
};

/** Collections: kind → [{ key, en, ko }] in display order. */
export const STATIC_ENTRIES = {
    events: events.map((e) => ({ key: e.slug, en: e, ko: ko.events?.[e.slug] ?? null })),
    posts: posts.map((p) => ({ key: p.slug, en: p, ko: ko.posts?.[p.slug] ?? null })),
    companies: companies.map((c) => ({ key: c.key, en: c, ko: null })),
};

/** Media records keyed by id, with the Korean alt text attached (`altKo`). */
export const STATIC_MEDIA = Object.fromEntries(
    Object.entries(media).map(([id, m]) => [id, { ...m, altKo: mediaAltKo[id] ?? null }]),
);
