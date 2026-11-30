# HANDOVER — KBBCC

_Last updated: 2026-11-30 · **Phase 2 complete** (2.4 collections + forms + inbox, 2.5 users, audit viewer, settings, security headers, deploy guide) → next: **Phase 3 — e-commerce** (needs B&F / Kmarket.com details first) and **Phase 4 — launch** (needs the club's real content + domain)_

## Project snapshot
- Next.js 16.4.6 (App Router, JS), React 19.3, Tailwind v4.3 (via `@tailwindcss/turbopack`), React Compiler on, `cacheComponents` + `partialPrefetching` on.
- Fonts: Hahmlet (display) + Google Sans (UI/body), self-hosted via `next/font/local` from `app/fonts/` (variable woff2, latin only, OFL licences beside them).
- Design tokens: `app/globals.css` (`@theme`); docs in `DESIGN.md`.
- Dependencies added: `lenis` 1.3.27, `gsap` 3.15.1, `mongoose` 9.13.1, `jose` 6.2.18, `bcryptjs` 3.0.3, `zod` 4.6.7, `sharp` 0.35.5, `nodemailer` 10.6.2 (all exact-pinned). Node >= 20.19 (`engines`).
- Env: `.env.example` (committed) lists every variable for all Phase 2 sub-phases; `.env` is gitignored. Validated by `lib/server/env.js` (zod).

## Folder map
- `app/[locale]/layout.js` — ROOT layout (locale is a root param): `<html lang>`, fonts, metadata (og:locale), loader head script, `<InitialLoader>`, `<SmoothScroll>`; `generateStaticParams` → en + ko
- `proxy.js` — locale routing (see decision 49) · `app/global-not-found.js` — 404 for unmatched URLs (`experimental.globalNotFound`) · `app/font-config.js` — shared `next/font/local` setup
- `lib/i18n/config.js` (client-safe: `LOCALES`, `localizePath`, `stripLocale`, cookie name) · `lib/i18n/server.js` (`getLocale()` via `next/root-params`, `getDictionary()`, `localeAlternates(path)`, `deepMerge`) · `lib/i18n/dictionaries/{en,ko}.js` — UI strings
- `components/i18n/LocaleLink.js` — the ONLY link component (wraps next/link, adds `/ko`) · `components/i18n/LocaleSwitch.js` — EN / KO switch
- `content/ko/` — Korean overrides per content document (`index.js` registry), merged over English by index/key
- `app/[locale]/(site)/` — public site route group (all routes below moved under `app/[locale]/` on 2026-11-19; paths in this list are relative to it): `layout.js` (skip link, Header, `<main>`, Footer), `page.js` (homepage). Phase 2 admin gets its own group.
- `components/layout/` — `Header.js` (server) + `HeaderClient.js` (scroll state, hide-on-scroll, mobile menu dialog), `Footer.js` (marquee, columns, cached year)
- `components/home/` — one file per homepage section: Hero (+HeroIntro), Intro, Pillars, Clubhouse, Events, Membership, Leadership, Companies, Moments (+MomentsTrack), Visit
- `content/companies.js` — member companies (real list, `key`, `name`, `logo` media id|null, `url`|null) → `getCompanies()` in `lib/content.js`; section copy in `content/home.js` → `companies` (+ `content/ko/home.js`). `components/motion/SetTheTable.js` — table top opens from its centre line, place cards are set down by hand, RESERVED stamp pressed last. Logos: `public/images/brand/companies/<key>.png` (cleaned), sources in `design-refs/company-logos-source/`
- `components/ui/` — `SectionLabel`, `Ornament`, `Arrow`, `ArrowLink` (the only CTA style; no pill buttons)
- `components/motion/` — `Parallax`, `SplitHeading` (line-mask heading reveal, SplitText), `ScrubText` (word-by-word scroll fill), `StackPanels` (sticky stacked panels + depth), `Shutters` (hanji lattice shutters open on scroll), `Marquee` (scroll-velocity marquee), `DrawLine` (scroll-drawn hairline). All lazy GSAP, all static under reduced motion.
- `components/ui/Select.js` — themed, accessible select (combobox + listbox, keyboard, typeahead, hidden input for FormData); `components/ui/LineArt.js` — ring / lattice hairline ornaments
- `components/gallery/GalleryBrowser.js` (filter + masonry + `<dialog>` lightbox), `components/news/NewsList.js`, `components/contact/ContactForm.js` + `MapEmbed.js` (click-to-load facade), `components/forms/Field.js` (shared field + input style), `components/page/LegalPage.js`
- `app/(site)/gallery`, `app/(site)/news`, `app/(site)/news/[slug]`, `app/(site)/contact`, `app/(site)/privacy`, `app/(site)/terms`, `app/not-found.js` (global 404 with site chrome)
- `content/gallery.js`, `content/news.js` (posts: news | notice, block body), `content/contact.js`, `content/legal.js`
- `app/sitemap.js`, `app/robots.js` (disallows /dev/), `app/manifest.js`, `app/opengraph-image.js` (default share image, static at build) · `lib/seo.js` (`SITE_URL`, `absoluteUrl`) · `components/seo/JsonLd.js` (Organization on home, Event on event pages, NewsArticle on news pages)
- `app/(site)/members/` + `components/members/` (`OfficeBearers`, `ExecutiveCommittee`, `Directory`, `Country`) + `content/members.js` (getter: `getMembersPage()`, officers sorted by `rank`)
- `components/page/` — `PageHero` (inner-page hero; h1 never hidden), `CtaBand`
- `components/about/`, `components/membership/`, `components/events/` — page sections; `ApplicationForm` + `EventsBrowser` are the client islands
- `app/(site)/about`, `app/(site)/membership`, `app/(site)/events`, `app/(site)/events/[slug]` (generateStaticParams over all slugs; unknown slug → 404)
- `content/about.js`, `content/membership.js`, `content/events.js` (events collection with admin-set `status`)
- `public/images/brand/logo.png` — official emblem cut out from the JPEG (corner background removed by flood fill, ribbon intact); `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico` generated from it
- `content/navigation.js`, `content/home.js` — nav + homepage copy (mirrors future Mongo docs); `draft: true` marks placeholder copy
- `app/dev/media/` — dev-only media/grade preview (`/dev/media`, 404 in production)
- `app/dev/motion/` — dev-only motion check (`/dev/motion`: anchors, Reveal, GSAP scrub/parallax)
- `lib/motion/runtime.js` — Lenis singleton + `loadGsap()` (lazy) + Lenis↔gsap.ticker handover
- `components/motion/SmoothScroll.js` — mounted once in `layout.js`; starts Lenis, adds `html.motion-ready`, follows reduced-motion live
- `components/motion/Reveal.js` — library-free scroll reveal (shared IntersectionObserver; CSS in `globals.css`)
- `components/loader/` — first-visit loader: `loaderScript.js` (inline head script + storage key/TTL), `InitialLoader.js` (server markup), `LoaderController.js` (client: waits, progress, exit). Styles in `globals.css` (`.loader*`, `grain` utility)
- `components/motion/useGsap.js` — `useGsap(scopeRef, ({ gsap, ScrollTrigger, reduce }) => {...})`; auto-reverted on unmount
- `content/` — static content that mirrors future MongoDB documents (`site.js` = settings singleton, `media.js` = media collection)
- `lib/content.js` — **the only way components read content** (`getSiteSettings`, `getMedia`, `getMediaList`); `server-only`
- `lib/unsplash.js` + `lib/unsplash.config.mjs` — `unsplashSrc(photoPath)`; host + the ONE allowed query string live in the `.mjs` (shared with `next.config.mjs`)
- `components/ui/InlineScript.js` — pre-paint inline script without React's dev "script tag" warning (used for the loader head script)
- `components/media/ClubImage.js` — the only image primitive (next/image + grade + blur placeholder)
- `public/images/club/` — real club photos, renamed by scene (15 files)
- `public/images/brand/logo-source.jpeg` — low-res source logo (324px JPEG); needs a vector replacement
- `design-refs/inspiration/` — taste references (moved out of `public/` so they are not deployed)
- `design-refs/_unused-club-photos/` — duplicates, burst shots and the AI banner (kept, not deleted)

- **Admin (Phase 2.1)** — everything under `/admin` has its own root layout and neutral light theme:
  - `app/admin/layout.js` (root: html/body, `admin.css`, noindex, one `<Suspense>`) · `app/admin/admin.css` (admin tokens; Tailwind scans only admin files)
  - `app/admin/login/` (`page.js` + `actions.js` → `loginAction`) · `app/admin/(panel)/` (`layout.js` = auth + `AdminShell`; `page.js` dashboard; `account/` change password; `forbidden/`; `error.js`; `actions.js` → `logoutAction`)
  - `app/api/admin/auth/refresh/route.js` — refresh-token rotation (GET = proxy redirect flow, POST = keep-alive)
  - `components/admin/` — `ui.js` (Button, TextField, Alert, Badge, Panel, PageHeader), `AdminShell`, `SidebarNav`, `nav.js` (sidebar config with permission + `phase` for not-yet-built modules), `SessionKeepAlive`, `LoginForm`, `ChangePasswordForm`, `audit-labels.js`
  - `lib/server/` — `env.js`, `db.js` (connection singleton), `models/` (User, Session, AuditLog, RateLimit — plain ESM, no `@/` alias, so scripts can import them), `audit.js` (`audit()`, `listAudit()`), `rate-limit.js`, `request-meta.js`
  - `lib/server/auth/` — `jwt.js`, `cookies.js`, `paths.js`, `gate.js` (used by proxy, no DB), `password.js`, `roles.js` (RBAC, pure), `session.js` (create/rotate/revoke), `dal.js` (`getCurrentUser`, `requireUser`, `requirePermission`, `authorizeAction`)
  - `scripts/db-setup.mjs` → `npm run db:setup` (indexes + first super admin)
- **Content + media (Phase 2.2):**
  - `content/sources.js` — static files grouped as Mongo stores them (`STATIC_DOCUMENTS`, `STATIC_ENTRIES`, `STATIC_MEDIA`, admin labels). Used ONLY by the content store (fallback) and the seed script.
  - `lib/server/content-store.js` — `loadDocument(key)`, `loadEntries(kind)`, `loadMediaMap()` (`"use cache"` + `cacheTag`), `CONTENT_TAG`, `ALL_CONTENT_TAGS`, uncached `readAllContent()` / `contentStatus()` for the admin. `lib/content.js` keeps every getter + shape; only the bodies call the store.
  - `lib/server/models/Media.js` (`Media`, `MEDIA_GRADES`, `MEDIA_SOURCES`, `MEDIA_KEY_PATTERN`) · `lib/server/models/Content.js` (`ContentDocument` singletons, `ContentEntry` collections: events/posts/companies)
  - `lib/server/media/` — `process.js` (magic-byte sniff, sharp → WebP + blur, key from file name), `storage.js` (`MEDIA_DIR` fs: atomic save, delete, name guard), `library.js` (list/get/create/update/delete), `usage.js` (`buildMediaUsageIndex()` — where each media id is referenced)
  - `app/api/admin/media/route.js` — POST upload (one file per request) · `app/media/[name]/route.js` — serves `MEDIA_DIR` files
  - `app/admin/(panel)/media/` — `page.js` (uploader, search/filter grid, usage badges, paging), `[key]/page.js` (focal point + crop previews, alt EN/KO, grade, credit, usage list, delete), `actions.js` (`updateMediaAction`, `deleteMediaAction`) · `components/admin/media/` (`MediaUploader`, `MediaEditForm`, `DeleteMediaForm`, `labels.js`)
  - `scripts/content-seed.mjs` → `npm run db:seed-content` (`--dry-run`, `--force`) · `scripts/lib/alias-hooks.mjs` (lets Node import `/content` files: `@/` alias + extension-less imports)
  - `public/images/members/shafiul-islam.jpg` — MD Shafiul Islam's portrait (Sifat, 2026-11-30)
- **Page editors (Phase 2.3):**
  - `lib/content-schemas/fields.js` — field builders `f.text/textarea/lines/url/href/email/phone/number/boolean/select/image/images/group/list` (+ `t: true` = translatable) · `lib/content-schemas/index.js` — `CONTENT_SCHEMAS` per document key (label, description, public `path`, fields). **Adding a page editor = adding its schema here.** Client-safe (the editor imports it too).
  - `lib/server/content-validation.js` — schema → zod (EN loose: undescribed keys kept; KO: only `t` fields, described non-translatable fields forbidden), href safety + media-exists walk over the whole doc, `pruneOverrides()`
  - `lib/server/content-admin.js` — `getEditorState`, `saveDraft`, `publish`, `discardDraft`, `listVersions`, `getVersion`, `restoreToDraft`, `listContentDocuments`, `listMediaOptions`; `ContentConflictError`
  - `lib/server/models/Content.js` — `ContentDocument` gained `draft`, `draftRev`, `publishedAt`, `publishedBy`; new `ContentVersion` (snapshots, newest 50 per key)
  - `app/admin/(panel)/pages/` — `page.js` (all documents: draft/version status), `[key]/page.js` (editor), `[key]/history/page.js` (versions, "fields that differ from live", restore), `actions.js` (`editorAction` save/publish/discard, `restoreVersionAction`)
  - `components/admin/content/` — `ContentEditor` (tabs, sticky action bar, unsaved warning; `entry` prop = collection-item mode), `Fields` (renderers), `MediaPicker` (`<dialog>`), `RestoreForm`, `state.js` (`getIn/setIn/listOp/normalize`)
- **Collections, forms, inbox (Phase 2.4):**
  - `lib/content-schemas/entries.js` — `ENTRY_SCHEMAS` for `events`, `posts` (body blocks p/h/quote/list via `showIf`), `companies` (ordered)
  - `lib/server/content-admin.js` (bottom) — `listEntries`, `getEntry`, `createEntry`, `updateEntry`, `setEntryPublished`, `moveEntry`, `deleteEntry` (+ category/type key checks against the taxonomies)
  - `app/admin/(panel)/collections/` — `[kind]/page.js` (list: publish/unpublish, reorder, delete), `[kind]/new`, `[kind]/[key]` (editor), `actions.js` (`entryEditorAction`, `entryRowAction`) · `components/admin/ConfirmButton.js`
  - `lib/server/forms.js` (`submitForm`: honeypot, zod, rate limits, Mongo, email via `after()`) · `lib/actions/forms.js` (public Server Actions) · `ApplicationForm` + `ContactForm` now submit for real
  - `lib/server/mail.js` (nodemailer pooled SMTP, plain text, header-safe) · `lib/server/models/Submission.js` (+ retention `expiryFor`)
  - `lib/server/inbox.js` · `app/admin/(panel)/inbox/` (list, `[id]` detail, `actions.js`) · `app/api/admin/inbox/export/route.js` (CSV) · `components/admin/InboxControls.js`, `inbox-labels.js`
- **Users, audit, settings, hardening (Phase 2.5):**
  - `lib/server/users.js` + `app/admin/(panel)/users/` (list, `new`, `[id]`: access, password reset, devices) · `components/admin/UserForms.js`
  - `lib/server/audit.js` → `searchAudit`, `auditActionGroups` · `app/admin/(panel)/audit/page.js` (filters + before/after table)
  - `lib/server/models/SystemSetting.js` + `lib/server/system-settings.js` (proxy-safe cached read, redirects, maintenance page HTML) · `app/admin/(panel)/settings/` · `components/admin/SettingsForm.js` · `proxy.js` applies redirects / maintenance / noindex
  - `lib/server/db-core.js` — connection without `server-only` (proxy imports it); `lib/server/db.js` re-exports it for app code
  - `next.config.mjs` — security headers + production CSP · `docs/DEPLOY.md` · `scripts/backup.sh`

## Local setup (backend)
1. `npm install` (adds mongoose, jose, bcryptjs, zod).
2. In `.env`: `MONGODB_URI`, `AUTH_JWT_SECRET` (`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`), `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` (≥8 chars). Sifat's `.env` already has Atlas (`cluster0.rt9yqps`, db `kbbcc`), a real JWT secret, seed email, Gmail SMTP user (he sets `SMTP_PASS` himself — never read it).
3. `npm run db:setup` → indexes (incl. Media/ContentDocument/ContentEntry) + first super admin. Then clear `ADMIN_SEED_PASSWORD`.
4. `npm run db:seed-content` → imports `/content` (+ Korean) and the 47 media records into Mongo. Safe to re-run (only adds what's missing); `-- --dry-run` to preview, `-- --force` to overwrite with the files (uploads never touched).
5. `npm run dev` → `/admin` → sign in → dashboard shows "Website content: Database". On an already-running server press **Refresh public site** after seeding.
6. `/admin/media` → upload, edit alt/focal point, check "Where it's used". Files land in `./storage/media` (gitignored).
7. Email: set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS` (Google App Password), `MAIL_FROM`, `MAIL_INBOX_TO` → Admin → Settings → Send test email.
8. Production deploy, nginx, SSL and nightly backups: **`docs/DEPLOY.md`**.

## Hosting
- **Now:** Vercel — https://korea-bangladesh-club.vercel.app (`SITE_URL` there). Every `.env` variable must also be added in Vercel → Project → Settings → Environment Variables (`.env` is not deployed). `TRUST_PROXY=true` on Vercel. MongoDB Atlas → Network Access must allow `0.0.0.0/0` (Vercel has no fixed IPs).
- **Launch:** Hostinger VPS **KVM 1** with the real domain (Node + PM2 + nginx + Let's Encrypt). Media uploads only work properly there: Vercel's filesystem is ephemeral, so uploads on Vercel disappear — test the media library locally / on the VPS.
- **VPS media:** `MEDIA_DIR=/var/www/kbbcc/storage/media` (owned by the Node user, outside the app folder so deploys never wipe it; back it up with Mongo). nginx: `client_max_body_size 12m;` (uploads). Optional speed-up: `location /media/ { alias /var/www/kbbcc/storage/media/; add_header Cache-Control "public, max-age=31536000, immutable"; add_header X-Content-Type-Options nosniff; }` — otherwise the Next route serves them.
- **Deploy order with content:** `npm run db:setup` → `npm run db:seed-content` (first time) → `npm run build` → start. A build with a reachable, seeded DB bakes Mongo content into the static shells.
- Testing `npm run build && npm start` over plain http on a LAN IP (not localhost): set `AUTH_COOKIE_SECURE=false`, otherwise the browser drops the Secure cookies.

## Phase plan
- **Phase 0 — Foundation**
  - [x] Step 0: Audit
  - [x] Step 1: Assets organised, design tokens, fonts, DESIGN.md, HANDOVER.md
  - [x] Step 2: Image strategy (Unsplash remotePattern, AVIF/WebP, quality allowlist, localPatterns), photo grade utilities, media registry with blur placeholders, content access layer, `/dev/media` preview
  - [x] Step 3: Motion foundation — Lenis (anchors, stopInertiaOnNavigate), lazy GSAP + ScrollTrigger on one ticker, `<Reveal>`, `useGsap`, reduced-motion everywhere, `/dev/motion`
  - [x] Step 4: Initial loader — SSR overlay, head-script gating (no flash), waits for fonts + images in first 2.5 viewports (min 4.2s, cap 6.5s), hairline progress, curtain exit, scroll lock, CSS failsafe, `onLoaderDone()` hook
- **Phase 1 — Static frontend** (one section per step)
  - [x] 1 Header/Nav · [x] 2 Hero (Seoul|Dhaka diptych) · [x] 3 Intro · [x] 4 Pillars (Trade/Investment/Culture) · [x] 5 Clubhouse · [x] 6 Events · [x] 7 Membership band · [x] 8 Leadership · [x] 9 Moments (pinned horizontal) · [x] 10 Visit · [x] 11 Footer
  - [x] 12 About (story, values, committee, CTA) · [x] 13 Membership (benefits, tiers, process, FAQ, application form UI) · [x] 14 Events (filterable list with cursor preview + detail pages) · [x] 15 Gallery (+ Unsplash credits, auto-collected) · [x] 16 News & notices (list + detail) · [x] 17 Contact (form + map facade), Privacy, Terms, custom 404
  - [x] 18 Responsive + a11y pass (axe-core: 0 violations on 10 pages × desktop/mobile; no overflow at 360/768/1024/1920; keyboard + skip link verified) · [x] 19 SEO (sitemap, robots, manifest, OG image, canonicals, JSON-LD) · [x] 20 Lighthouse mobile 90+ (median: home 91, membership 93, event 95; others 89–97; a11y/BP/SEO 100)
- **Phase 1.5 — Sifat feedback (2026-11-19)**
  - [x] 21 Hero city labels → "South Korea" / "Bangladesh" (city + coords stay as the sub-line); hero body copy says "South Korea and Bangladesh"
  - [x] 22 Header wordmark: "KBBCC" text removed, full name as a two-line lockup at all sizes; nav: Membership removed (reached via "Apply for membership" CTA → `/membership`), **Members** added
  - [x] 23 `/members` page: PageHero · Office bearers (President feature + staggered officer portraits) · Executive committee (ivory ledger) · Member directory (grouped by category, no JS) · CtaBand
  - [x] 24a i18n foundation (Option A, no dependency — Sifat 2026-11-19): `app/[locale]` root, `proxy.js`, EN/KO switch in header + mobile menu, `LocaleLink`, localized content layer, hreflang + sitemap alternates, global 404, Korean nav labels + header UI strings
  - [x] 24b–f Whole site in Korean (Sifat: only the nav changed after 24a): every page's copy, events + news collections, UI strings (forms, validation errors, filters, footer, loader, 404, aria labels), page `<title>`/description, image alt text, dates via `Intl`. Checked by a script that walks every `/ko` page's visible text + aria labels: only brand names, addresses and photographer names stay in Latin script.
  - [ ] 24g Korean web font decision · [ ] Korean proofreading by a native speaker
- **Phase 1.6 — Member companies (Sifat, 2026-11-30)**
  - [x] 25 Homepage "Member companies" section (after Leadership, before Moments): **"Set the table"** — 10 real companies as hanji place cards on the club table (real logos in their own colours) + one empty seat stamped RESERVED → `/membership`. (A first ivory "ruled register" version with greyscale→colour hover was rejected by Sifat as AI slop.)
  - [x] 26 `/members`: every office bearer / committee / directory entry shows one of the real companies next to the designation; directory "Corporate members" = the 10 companies (EN + KO)
- **Phase 2 — Backend + admin dashboard** (Next.js + MongoDB; one sub-phase per chat)
  - [x] **2.1 Foundation + auth** (2026-11-30): env + Mongo connection · User/Session/AuditLog/RateLimit models · login (bcrypt) → 15-min JWT access cookie + rotating refresh token with reuse detection · RBAC (super_admin/admin/editor/viewer) · login rate limit per email + IP · proxy gate for `/admin` · `/admin` root layout (neutral light), login, dashboard shell, my account (change password, forced on first login), forbidden, error boundary · audit helper · `npm run db:setup`
  - [x] **2.2 Media library + content migration** (2026-11-30): `Media`, `ContentDocument`, `ContentEntry` models · upload route (magic-byte sniff, 40 MP limit, EXIF rotate + strip, ≤2560px WebP, 8px blur, sha256 dedupe, rate limit, same-origin, audit) · files via Node `fs` in `MEDIA_DIR` + `/media/[name]` route (immutable cache, ETag/304, nosniff, CSP sandbox) · `npm run db:seed-content` · `lib/content.js` → content store (`"use cache"` + tags, static fallback) · media library UI (grid, search/filter, drag-drop multi upload with progress, alt EN/KO, grade, credit, focal point + crop previews, usage, guarded delete) · dashboard "Website content" panel + "Refresh public site" · `sharp` 0.35.5 direct dependency (Sifat approved)
  - [x] **2.3 Page content editors** (2026-11-30):
    - [x] Step 1: engine — schema-driven editor, EN/KO tabs (list ops mirrored to KO), media picker, save draft (editor) / publish (admin), discard, optimistic lock, history (50) + restore-to-draft, `updateTag` on publish, audit before/after · **Site settings** + **Navigation**
    - [x] Steps 2–9: **Home** (all 11 sections) · **About** · **Membership** · **Members page** (president, officers with order, committee, directory categories → members) · **Contact** (subjects, form, map) · **Gallery** (photos, captions, category, event) · **Privacy & terms** · **Event categories** + **News types** (taxonomy adapter). Every page has a "Search & sharing" group (title + description, EN/KO).
    - [ ] Step 10 draft preview on the public site — **deferred on purpose** (see decision 74)
  - [x] **2.4 Collections + inbox** (2026-11-30): Events, News & notices, Member companies CRUD (EN/KO, publish/unpublish, reorder companies, delete) · the members directory is edited in Pages → Members page (one document) · membership + contact forms → Server Actions (zod, honeypot, IP + email rate limits, MongoDB, SMTP email after the response) · inbox (filters, search, status, notes, retention, CSV export) · `nodemailer` (Sifat approved)
  - [x] **2.5 Users, audit, settings, hardening** (2026-11-30): user management (create with one-time temporary password, role/status, reset password, devices list + sign out, super-admin protections) · audit log viewer (filters, before/after) · Settings (maintenance mode, site-wide noindex, redirects, SMTP test) · dashboard "Needs attention" · security headers + production CSP (0 violations on 9 pages) · `docs/DEPLOY.md` + `scripts/backup.sh` · per-page SEO title/description is in every page editor (2.3). **2FA dropped** (Sifat, 2026-11-30).
- **Phase 3 — E-commerce:** single-store B2B/B2C, managed by the club, connected to B&F's Kmarket.com.
- **Phase 4 — Launch:** real content from the club, Korean proofreading, Hostinger KVM 1 setup (PM2, nginx, SSL, backups of Mongo + `MEDIA_DIR`), domain, Lighthouse re-run, Search Console.

## Decisions (locked)
1. **Body font is Google Sans** (Sifat, 2026-11-17; was Jost, originally Plus Jakarta Sans — rejected as an AI default). Variable 400–700, so nothing below 400 in UI text.
2. **Images:** use the club photos wherever they fit; fill the gaps with Unsplash. All images are routed through the content layer so the admin dashboard can replace them in Phase 2.
3. **Animation library strategy:** avoid Framer Motion's stock look. Plan: GSAP (core + ScrollTrigger, plus SplitText where needed; all free since 2025) **loaded lazily in client islands only** — never in the critical path — synced with Lenis's RAF, with `gsap.matchMedia()` for reduced-motion. Simple reveals use CSS + IntersectionObserver with no JS library. anime.js v4 is the fallback if GSAP's bundle cost shows up in Lighthouse. Approved by Sifat and implemented in Step 3 (see decision 9).
4. **Initial loader (4–5s), done in a Lighthouse-safe way:**
   - Server-rendered overlay (no JS needed to show it); the real page paints underneath at full opacity, so LCP is the real hero and not a delayed reveal.
   - While the overlay shows: wait for `document.fonts.ready` + above-the-fold and next-section images (`img.decode()`), with a 4–5s minimum hold and a hard cap so a slow network never traps the user.
   - Shown on first visit, then not again for 12h (`localStorage`, `LOADER_TTL_MS`; per-tab sessionStorage replayed it in every new tab). `?loader` in the URL forces it. Reduced motion: 0.7s hold, no animation.
   - Implemented in Step 4. Off-DOM image warm-up (same srcset/sizes) instead of mutating `<img loading>` — mutating caused hydration mismatches on streamed segments.
   - Hero intro animations must start from `onLoaderDone()` (fires at exit start, or immediately when skipped).
   - Lighthouse risk: lab runs always get a fresh profile, so they always see the loader → **Speed Index will be penalised** (~10% weight). LCP itself is not delayed (content paints underneath). Re-measure after the hero ships; if mobile score < 90, lower `MIN_MS` rather than hide the loader from Lighthouse.

5. **Content layer contract:** components never import `/content/*`; they call async getters in `lib/content.js`. Phase 2 swaps only those function bodies to MongoDB + `"use cache"` + `cacheTag`. Unknown facts (phone, email, socials) stay `null` and the UI hides them — never invented.
6. **Images:** every image is a `Media` record (id, src, alt, width, height, objectPosition, grade, source, credit, blurDataURL) rendered through `ClubImage`. Unsplash photos get added to `content/media.js` with `source: "unsplash"`, `grade: "soft"` and a credit, in the step where they are first needed. Phase 2 uploads must generate width/height/blurDataURL server-side (sharp).
7. **Grade treatment is CSS, not baked into files** (`photo-grade`, `photo-grade-soft`, `photo-fade-b` in `globals.css`), so admin-uploaded photos get the same look automatically.
8. **next/image (Next 16):** use `preload` (not the deprecated `priority`) for the LCP image; allowed qualities are `[60, 75]` only; formats AVIF then WebP.

9. **Motion rules:**
   - Initial JS carries only Lenis + the runtime (~9 KB gz). GSAP loads lazily via `useGsap` (verified: no GreenSock code in the initial chunks).
   - Default to `<Reveal>` (CSS). Use `useGsap` only for scroll-scrubbed or sequenced effects. Do not add Framer Motion.
   - Never wrap the LCP element (hero heading/image) in `<Reveal>` or any opacity-0 start state.
   - Reduced motion: Lenis is not created; Reveal shows content immediately; `useGsap` passes `reduce: true` → set final states only.
   - Reveal failsafe: if the motion runtime never boots, hidden content appears after 4s.
   - SplitText (free in gsap 3.13+) is allowed for display headings when a section needs it; import it lazily like ScrollTrigger.
   - gsap is under GreenSock's "Standard no-charge" licence: fine for this client site.

10. **Homepage composition:** sections are server components fed by `getHomePage()`; only Header, HeroIntro, Reveal, Parallax, MomentsTrack are client islands. The h1 ("Two nations. / One table.") is never hidden — hero intro animates only images, seam and secondary text, triggered by `onLoaderDone()`.
11. **Images (Sifat, 2026-11-17):** club photos are used only where they genuinely fit (sessions, recognition, dinners, portrait). Everything else uses curated free-licence Unsplash photos (8 in `content/media.js`, each with credit). All are admin-replaceable.
12. **No Google Maps iframe** on the homepage (heavy JS for one link) — address + "Open in Google Maps" link. The Contact page can embed a click-to-load map later.
13. **Crimson token deepened to `#7A1820` (oxblood)** — the brighter red read too loud across a full-width band.

14. **Unsplash allowlist (bugfix 2026-11-17):** `remotePatterns: [new URL("https://host/**")]` forbids ANY query string, so every Unsplash URL 500'd. Now an object pattern with `search: UNSPLASH_QUERY` (exact match). Any other query → 400. Never add `search`-less patterns (that allows every query).
15. **Inline head script:** rendered via `InlineScript` (server `text/javascript`, client `text/plain`, per Next's "preventing flash before hydration" guide). `LoaderController` re-applies `data-loader` in `useLayoutEffect` because dev Strict Mode resets `<html>` attributes (no-op in production).
16. Dev-only notice "rendering with server caches disabled" = the request had `cache-control: no-cache` (DevTools "Disable cache" or hard reload). Not a bug.

17. **Homepage v2 (Sifat feedback 2026-11-17):** hero Dhaka pane → modern metro-rail aerial (Unsplash, Tatiana Mokhova); "What we do" rebuilt as full-screen stacked panels (was a dark zig-zag that read as boring); real logo in header, loader, footer and favicons.
18. **Motion inventory (homepage):** hero intro after loader + scroll-out split · Intro word scrub · section headings line-mask reveal · Pillars stacked panels · image curtain (clip) reveals · Clubhouse parallax · Membership hanji shutters · Moments pinned horizontal · footer velocity marquee. GSAP + SplitText stay out of the initial bundle (verified).
19. **Rule for full-bleed images:** `ClubImage` wrapper is `relative h-full`; to layer content over it, put it inside an `absolute inset-0` box (the Pillars bug where titles were pushed out of view).
20. **Events:** homepage "What's on" reads from `content/events.js` (first upcoming + latest past). `status` is admin-set, not computed from the date, so pages stay static.
21. **Membership form is a UI mock** (validation, honeypot, a11y done; submit only fakes success). Must become a Server Action (zod, rate limit, Mongo, email) in Phase 2 before launch. Tier "Apply" links scroll to `#apply` (no query preselect — would need `useSearchParams` + Suspense under cacheComponents).

22. **Theme direction (Sifat, 2026-11-17):** stay dark-first, add tonal rhythm instead of going light: `theme-ivory` sections (homepage Intro + Visit), warm-dark Clubhouse, static champagne `glow-lamp` (hero, membership band), `LineArt` ring/lattice behind Pillars and Moments headers. No animated/mesh gradients. Roll out to inner pages next (About values, Membership benefits + form are the candidates).
23. **Native `<select>` removed** from the application form (OS-drawn white option list). `Select` component instead; validation focuses `[data-field=name]`.
24. **About story heading is no longer sticky** (Sifat asked for it to stay in place). Event detail sidebar is still sticky by design.
25. `metadataBase` reads `SITE_URL` (env) — set it on deploy for correct OG image URLs.

26. **Tonal rhythm rolled out site-wide:** every `PageHero` has a lamp glow + ring line-art. Ivory sections: About Values · Membership Benefits + Application · Events "Recently" · event/news article bodies · Gallery credits · News list · Contact form · Legal bodies. Warm-dark: About Story, Membership FAQ, homepage Clubhouse.
27. **Marquee bug (home only):** it used a position-based ScrollTrigger whose end was measured before pins/images grew the page, so it stopped updating near the footer. Now uses `ScrollTrigger.observe` (scroll deltas/velocity only). Also `useGsap` now schedules one `ScrollTrigger.refresh()` after any trigger is created/reverted, so later pins never leave earlier triggers mis-measured.
28. **Contact form prefill:** event "Reserve a place" links go to `/contact?subject=<event-slug>` → subject "events" + message prefilled. Read via `useSyncExternalStore(location.search)` (no `useSearchParams` → no Suspense needed under cacheComponents). Form is a Phase-1 mock like the membership form.
29. **Map:** click-to-load Google Maps iframe (no third-party request or map JS until asked; privacy notice mentions it). Dark-styled with CSS filter.
30. **Legal pages are drafts** — sensible defaults for a club site (no tracking cookies; one localStorage value for the loader). Need the club's legal review before launch.

31. **Loader is first visit per 12h, not per page load** (`localStorage`). Test with `?loader`, a private window, or clear `kbbcc:loader-seen`.
32. **A11y fixes (step 18):** muted token #6B6A65 → #8C8A84 (was 3.4:1); header logo link name now matches visible text; Moments track is a focusable labelled region; Events "Upcoming/Recently" labels are h2 (`SectionLabel as="h2"`); decorative 404 numeral drawn via ::before.
33. **Responsive fixes:** Pillars title/body, membership tiers + process, news featured + list stack below `lg` (they overflowed at 768–1024). Footer link columns 2-up below `lg`.
34. **Performance (step 20):**
    - Loader has no per-frame JS: progress is one CSS transition (`.loader[data-progress]`). Images warm in two stages (on-screen first, then nearby) so they never compete with the LCP image.
    - GSAP/SplitText load only after the loader is done + `requestIdleCallback` (`afterLoaderIdle()` in runtime) — moved ~250 ms of TBT out of the critical window. CSS fallbacks cover the gap.
    - Hero/page-hero/detail images use `quality={60}` (grade overlay hides it); only the first hero pane is `preload`, the second is `eager`. Loader logo is `eager`, not `preload`.
    - Blur placeholders regenerated as 8px WebP (media.js 25 KB → 13 KB; smaller HTML/RSC).
    - Measured in a sandbox with fonts mocked and Unsplash replaced by local photos — re-run Lighthouse on the real deployment (real fonts + Unsplash) and set `SITE_URL`.
35. **SEO:** set `SITE_URL` in production (sitemap, robots, canonicals, OG and JSON-LD URLs all derive from it). Submit `/sitemap.xml` to Google Search Console after launch.

36. **Footer credit:** "Developed by STR Solutions LTD" (https://strsltd.com, new tab) after "All rights reserved." in `Footer.js`.
37. **ESLint:** `@next/next/no-img-element` is off only for `**/opengraph-image.js` / `**/twitter-image.js` in `eslint.config.mjs` (satori needs plain `<img>`). `npm run lint` is clean.
38. **Header hide-on-scroll fix:** direction now uses 12px hysteresis (`DIRECTION_PX`); 0px frames never change state. The old `y > lastY` check flipped the header during Lenis ease-out (it dropped ~17px for a moment). Verified: one hide on scroll down, one show on scroll up.

39. **Eyebrow redesign (Sifat: "AI slop"):** `SectionLabel` is now sentence case, 14px/500, normal tracking, with a hairline lattice lozenge — no numbers, no dash, no tracked caps (`eyebrow` utility). Hero/"Next on the calendar"/"Latest story" kickers use the same utility. Tracked-caps `text-label` stays for meta data only (categories, dates, form labels). `index` prop removed.
40. **Display font is Hahmlet** (Sifat, 2026-11-17; Cormorant read as a stock "luxury template" serif). Korean-foundry serif = real Korea link. No italic: title accent lines are colour-only, `font-synthesis-style: none` on `html`. Display scale re-tuned (lg 2.6–6rem, md 2.1–3.6rem, sm 1.75–2.3rem, tracking -0.01em) and the hard-coded display clamps (Pillars words, event dates, footer marquee, quotes, 404) scaled ~0.8. Membership "Apply" + Gallery credits grids now split at `lg` (headings overflowed at 768). Overflow scan: 0 issues on 11 pages × 360/390/768/1024/1440.
41. **Fonts are self-hosted** (`next/font/local`, `app/fonts/*.woff2`, from the Fontsource latin variable builds). `next/font/google` downloads every subset at compile time; on Sifat's network a Google Sans file timed out and `next dev` returned 500 ("Can't resolve @vercel/turbopack-next/internal/font/google/font"). Now builds need no network. To swap a font: drop the woff2 in `app/fonts/` and change `layout.js`.
42. **Hero diptych photos are Sifat's own picks from Pexels** (2026-11-17), self-hosted: `public/images/korea.jpg` (rain-washed Seoul alley at night with Hangul neon, Nuhyil Ahammed) and `public/images/dhaka.jpg` (elevated metro rail curving between towers, Siam Chowdhury). Media ids `hero-seoul-alley` / `hero-dhaka-metro`, `source: "pexels"`; Pexels credits now show in the Gallery credits list alongside Unsplash. (Tried before: Unsplash Yeouido night, N Seoul Tower sunset, a street-level MRT shot.) On mobile the Dhaka caption is hidden — that pane sits under the title and body copy.
43. **Hero/header legibility:** each hero pane has a top scrim (dark → transparent, under the caption) so the header and the city captions stay readable over bright skies; captions are `text-heading` with a soft text-shadow (were accent/muted and vanished on the Seoul sunset). Header tagline is sentence case 13px `text-heading/80` (was 10px tracked caps in `muted`).
44. **Hero has no divider — cursor split (Sifat chose it; a dashed route arc was rejected as not award-level):**
    - Desktop: both panes are 70% wide and overlap; the Dhaka pane dissolves in (soft ~5vw mask edge) at `--split`, which eases towards the cursor in `HeroIntro` (30–70%; hovering a city opens it up; rAF runs only while moving). Off on touch, mobile and reduced motion (rests at 50%).
    - Mobile: panes stacked, the lower one dissolves into the upper (no line).
    - City names "Seoul" / "Dhaka" (display-sm + coords; Sifat asked for smaller than display-md) sit large on their own sides — Seoul top-left, Dhaka top-right, aligned to `container-club` — and never move (Sifat). The figcaptions stay for screen readers; Seoul's shows on mobile.
    - Hero kicker ("A private members' club in Dhaka") removed at Sifat's request; `Hero.js` renders a kicker only if content has one.
    - `components/home/HeroRoute.js` is the unused arc experiment — delete it.

45. **Hero city labels are the countries** (Sifat): `city` = "South Korea" / "Bangladesh", `coords` = "Seoul · …" / "Dhaka · …". Field name `city` kept so the data shape doesn't change.
46. **Header wordmark = full club name** (two lines: "Korea Bangladesh" / "Business & Cultural Club"), "KBBCC" text removed (the acronym is in the emblem). To fit at 1024px, nav gap is `gap-6` and tracking `0.14em` below `xl` (`0.2em` from `xl`). Footer still shows the old KBBCC lockup — not changed.
47. **Navigation:** no Membership item; the header CTA "Apply for membership" goes to `/membership` (top of page, not `#apply`). "Members" (`/members`) is in the primary nav; footer "The Club" column has "Our members" + "Membership".
48. **Members page data is DUMMY** (Sifat asked for placeholders): every name/company in `content/members.js` is invented and marked `draft: true`; portraits are 13 Unsplash stock photos (`member-portrait-01…13`, credits auto-listed on Gallery). This is the one exception to decision 5 — must be replaced by the club's real list before launch. Directory is grouped by category (founding / life / corporate / general); Phase 2 → `members` collection with `rank`, `category`, `country`, `since`, `image`, `published`.

49. **i18n = Option A, no library** (Sifat, 2026-11-19), following Next 16's own i18n guide:
    - URLs: English unprefixed (`/about`), Korean `/ko/about`. `proxy.js`: `/en/*` → 308 to unprefixed; `/ko/*` served; unprefixed → 307 to `/ko/*` if cookie `kbbcc-locale=ko`, else rewritten to `/en/*`. No Accept-Language sniffing (crawlers + first visit = English).
    - Locale is read with `next/root-params` (`getLocale()`), so content getters/components need no prop drilling. Getters take an optional `locale`; route handlers (sitemap) must pass it — root params don't work there.
    - Korean content = partial overrides in `content/ko/*` merged over English (arrays by INDEX — keep order identical; hrefs/media ids come from English). Missing keys show English. Phase 2: a `ko` field per document.
    - Always import `Link` from `@/components/i18n/LocaleLink` (never `next/link`) and keep hrefs locale-free in content.
    - `stripLocale` also strips `/en`: on rewritten English pages `usePathname()` returns `/en/...` during prerender (bug found + fixed: switch linked to `/ko/en/members`).
    - Switch = plain `<a hreflang>` links (crawlable, no JS needed) + cookie on click; full page load because `<html lang>` changes.
    - Page metadata: `generateMetadata` → `alternates: await localeAlternates("/path")` (canonical per locale + hreflang en/ko/x-default). Sitemap lists every URL in both languages with alternates.
    - Korean type: Hangul falls back to OS Korean faces (stacks in `@theme`); `html:lang(ko)` → `word-break: keep-all`, and all `tracking-*` utilities drop to 0.02em on Korean pages.
50. **404s:** unmatched URLs → `app/global-not-found.js` (English chrome; real 404 status + full HTML). `notFound()` inside pages → `app/[locale]/not-found.js`. Both render `components/page/NotFoundView.js`. `Header`/`Footer` accept an optional `locale` prop for this case. A catch-all `[...rest]` route was tried first and rejected: under cacheComponents it served an empty error shell.
51. Header CTA has `shortLabel` ("Apply" / "가입 신청") shown only between `lg` and `xl`, where the nav + language switch leave no room.

52. **Where translations live** (all DRAFT, `content/ko/*` + `lib/i18n/dictionaries/ko.js`):
    - Page documents (`home`, `about`, `members`, `membership`, `contact`, `gallery`, `legal`, `navigation`): partial overrides merged over English **by index** for arrays — keep the order identical to the English file.
    - Collections (`events`, `posts`) and their category/type labels: keyed by **slug / key** (admin may reorder). Post `body` blocks merge by index.
    - Media alt text: `content/ko/media.js` keyed by media id; `getMedia(id, locale)`.
    - Interface text (labels, buttons, form fields + errors, filters, aria labels, footer, loader, 404, events/news index heroes, legal/events/news meta): `lib/i18n/dictionaries/{en,ko}.js`. Server components call `getDictionary()`; client islands (`ApplicationForm`, `ContactForm`, `EventsBrowser`, `GalleryBrowser`, `NewsList`, `MomentsTrack`) get a `t` prop from their server parent.
    - **Dates are never translated by hand**: `lib/content.js` formats `event.dateLabel` (`day`, `month`, `weekday`, `short`, `full`) and `post.dateLabel` from the ISO `date` with `Intl` (`en-GB` / `ko-KR`, UTC). The `dateLabel` fields in `content/events.js` / `news.js` are now unused.
    - Every content getter resolves the locale ONCE (`locale ??= await getLocale()`) and threads it through `resolveMedia(value, locale)`; route handlers must pass `locale` (sitemap passes `"en"`).
    - Brand stays English on purpose: header wordmark, KBBCC loader lockup, footer marquee/club name, street address, company names of Bangladeshi members. Korean members' names are in Hangul on `/ko` (dummy data).
    - Legal Korean text says the English version governs; still needs legal + native review.
53. **Korean 404:** proxy.js sets request header `x-kbbcc-locale` on `/ko/*`; `app/global-not-found.js` reads it inside `<Suspense>` (English shell, Korean streamed in). `LocaleLink`/`LocaleSwitch` fall back to the URL prefix when there are no route params (global 404). Korean styles use `:lang(ko)` so they also apply to a `lang="ko"` subtree (404 view), not only `<html lang="ko">`.

54. **President is real: Chongwan Park** (Sifat, 2026-11-19) — portrait `leader-portrait-01` (the homepage one). Set in `content/home.js` (leadership), `content/about.js` (committee) and `content/members.js` (office bearers president; replaces the dummy Mahbubur Rahman Chowdhury, who was also removed from the corporate directory, and his stock portrait `member-portrait-08` was deleted so it is not credited). `org`, `country` and `message` are `null` until the club supplies them (UI hides them) — no words are put in his mouth on /members. The homepage quote is still `draft: true` placeholder copy and must be replaced by his real message. Name is in Latin script on /ko until his Hangul spelling is confirmed. The portrait source is 276px, so /members shows it framed at ≤256px (never stretched).

55. **Admin = neutral light theme** (Sifat, 2026-11-30), separate from the site: own root layout `app/admin/layout.js` + `app/admin/admin.css` (`@import "tailwindcss" source(none)` + `@source` admin folders only). Navy primary, logo red for danger, Google Sans UI, Hahmlet only for page titles. No loader, no Lenis, no motion.
56. **Auth model (Phase 2.1):**
    - Access token: JWT HS256 (`jose`), `AUTH_ACCESS_TOKEN_TTL_MINUTES` (15), claims `sub` (user), `sid` (session), `role`, `tv` (user.tokenVersion). Cookie `__Host-kbbcc_at` (httpOnly, Secure, SameSite=Lax, Path=/). Names lose the prefix when `AUTH_COOKIE_SECURE=false`.
    - Refresh token: 32 random bytes, only its SHA-256 is stored (`Session.refreshHash`). Cookie `__Secure-kbbcc_rt` with **Path=/api/admin/auth** (never sent to pages). Rotated on every use; replaying an old one (>30 s after rotation) revokes the session + audits `security.refresh_reuse`. Idle TTL 7 d, absolute cap 30 d.
    - **proxy.js** only checks the JWT signature (no DB). GET without a valid token → 307 to `/api/admin/auth/refresh?next=` → rotate → back, or → `/admin/login?next=`. Non-GET (Server Actions) pass through; `SessionKeepAlive` POSTs the refresh endpoint ~2 min before expiry while the tab is visible.
    - **DAL is the real check** (`lib/server/auth/dal.js`): JWT + session not revoked/expired + user active + tokenVersion match, on every page/action (memoised per request). Pages call `requireUser()` / `requirePermission()` themselves — never rely on the layout alone. Actions call `authorizeAction(permission)` and return an error state.
    - The login page (not the proxy) redirects signed-in users away, so a valid JWT of a revoked session can't loop.
    - Passwords: bcryptjs cost 12, policy **≥8 chars** (Sifat, 2026-11-30), ≤72 bytes (bcrypt limit), no composition rules. Unknown email → dummy hash compare (same timing), same message for every failure (no enumeration).
    - Rate limits (Mongo fixed window, shared across processes): login `AUTH_MAX_LOGIN_ATTEMPTS` (5) per email + 30 per IP per `AUTH_LOCKOUT_MINUTES` (15); password change 10 / 15 min / user. Client IP from `X-Forwarded-For` only when `TRUST_PROXY=true`.
    - `/admin` responses: `X-Robots-Tag: noindex`, `X-Frame-Options: DENY`, nosniff, `Referrer-Policy: same-origin`; robots.txt disallows `/admin` + `/api/`.
57. **RBAC** (`lib/server/auth/roles.js`): super_admin (everything, incl. settings) · admin (content publish, media delete, inbox manage, SEO, users, audit) · editor (edit content, upload media, read inbox) · viewer (read only). New modules add a permission there, gate the page with `requirePermission` and the nav item with `permission`.
58. **Audit log** is append-only (update hooks throw), actor is a snapshot, TTL `AUDIT_LOG_RETENTION_DAYS` (365) via `expireAt`. Write with `audit({ action, actor, target, meta, changes })` — never throws. Action names: `auth.login`, `auth.logout`, `user.password_change`, `user.create`, `security.refresh_reuse`; content modules use `<entity>.<verb>` and pass `changes: { before, after }`.
59. **Indexes:** `autoIndex` is off in production; `npm run db:setup` syncs all indexes (incl. TTL) — run it after every deploy that adds a model. It also creates the first super admin from `ADMIN_SEED_*` (only if none exists), with NO forced password change (Sifat keeps his seed password; the club's own super admin takes over after handover).
60. **Forced password change:** (used by admin resets/invites in 2.5, not by the seed) a user with `mustChangePassword` is redirected to `/admin/account?setup=1` by `requireUser()` until they set a new password; changing it signs out every other device.

61. **Member companies = "Set the table" (Phase 1.6, Sifat 2026-11-30):**
    - Warm-dark section (`bg-bg-warm` + grain) after Leadership. A "table top" (surface + double hairline inlay) holds folded **place cards**: hanji-ivory stock (`theme-ivory grain`), a fold strip with the club lozenge, a contact edge at the bottom. Each card rests at its own small hand-set tilt (`TILT` array, CSS `rotate` property).
    - **Logos print in their real colours** (no greyscale, no colour-on-hover — Sifat called that AI slop). Name in small tracked caps under the logo; a company without a logo gets its name in Hahmlet 1.75rem.
    - Last card = the empty seat: dashed, crimson double-rule **RESERVED** stamp, "A seat for your company →" — the whole card links to `/membership`.
    - Layout: flex-wrap, `--cols` 2 / 3 (md) / 4 (lg) / 6 (xl), short last row centred. Cards: min-h on mobile (content grows), `aspect-[4/3]` from `sm` (3/2 clipped two-line names at xl).
    - Animation (`SetTheTable`, GSAP, once at "top 75%"): table layers open with `clip-path` from the centre line → cards drop in from a loose random angle (±11°) and settle at their tilt, `stagger { grid: "auto", from: "start" }` → stamp pressed (scale 1.8→1, back.out). GSAP animates `transform` only and clears it, so it never fights the CSS `rotate` (tilt) or `translate` (hover). Hover/focus: card straightens and lifts 6px. Reduced motion / no JS: table simply set.
    - Logos (`public/images/brand/companies/<key>.png`) were cleaned from Sifat's files for the ivory card: backgrounds removed (white / Parkscene's slate), white lettering meant for dark backgrounds recoloured to ink (Azrun, nexoIT tagline, B&F Group), cropped, max 200px tall. Originals: `design-refs/company-logos-source/` (moved out of `public/brand logo/` so they aren't deployed). Parkscene's file is only 181×26 — ask for a bigger one.
    - "B&F Company Ltd" = "BnF International Co. Ltd" (Sifat) → one entry, **10 companies**. Only STR Solutions has a `url`.
62. **Members page companies:** the people are still dummy; only the companies are real. Who works where is invented for layout — the club's real list replaces it. Corporate directory entries (10) have `country: null`, `since: null` (no invented facts about real companies beyond the dummy representative).
63. Unsplash portraits on `/members` sometimes render as broken (alt text) on the **first** load in `next dev` on Sifat's network: the image optimizer's first fetch from Unsplash times out; a reload shows them (verified: every URL returns 200 on retry). Not a code issue; goes away when photos are self-hosted/uploaded in 2.2.

64. **Content storage model (Phase 2.2):**
    - Singletons (`site`, `navigation`, `home`, `about`, `membership`, `members`, `contact`, `gallery`, `legal`, `eventCategories`, `postTypes`) → `ContentDocument { key, en, ko, version, updatedBy }`. `en` = full English doc (same shape as the file); `ko` = partial overrides merged by index (taxonomies: key → label map).
    - Collections (`events`, `posts`, `companies`) → `ContentEntry { kind, key (slug), order, published, en, ko }`, unique `(kind, key)`. Korean overrides live on the item, so reordering is safe.
    - Media → `Media { key (= the id content references), src, alt: { en, ko }, width, height, objectPosition, grade, source, credit, blurDataURL, file }`. The site still sees the old `Media` shape (`getMedia(id, locale)`).
    - `_meta` ContentDocument = seed marker: after it exists an empty collection stays empty (no fallback to files).
65. **Static fallback rules** (`content-store.js`): no `MONGODB_URI` / bad env / DB down → files, cached `minutes` (self-heals); DB up but doc not seeded → files, cached `hours`; from DB → cached `max`, refreshed only by tags. After a DB failure Mongo is skipped for 30 s (no 8 s wait per loader). Media: static records are the base, DB records override by key (a never-imported id still resolves).
66. **Cache tags:** `content:<key>`, `entries:<kind>`, `media`. Editors must `updateTag()` (Server Actions) the exact tag they changed; "Refresh public site" (content.publish) expires all of them. Route handlers can only `revalidateTag(tag, "max")`.
67. **Uploads:** route handler (not a Server Action: 1 MB body cap, no progress). One file per request; browser uploads sequentially with XHR progress; on 401 it refreshes the session once and retries. Server never trusts MIME/extension — magic bytes + sharp decode decide. SVG is refused on purpose (script risk). Shortest side ≥ 200px. Same file twice → existing record returned. Keys/file names are generated (`<slug>-<6 random>`), never the uploader's name. `MEDIA_MAX_UPLOAD_MB` max 10 (proxy body buffer).
68. **Media edit/delete:** edit = `media.upload` (writers); delete = `media.delete` (admin+), refused while `buildMediaUsageIndex()` finds any reference (EN or KO, pages/events/posts/companies) — replace it first. Deleting an upload removes its file. Audit: `media.upload` / `media.update` (before/after) / `media.delete` / `content.refresh`.
69. **Focal point** = `objectPosition` ("x% y%"), set by clicking/arrow keys on the image; previews show 16:9, 4:3, 4:5, 1:1 crops. Grade stays CSS (decision 7).
70. **MD Shafiul Islam** (Sifat, 2026-11-30) — real: Managing Director, STR Solutions Ltd. Replaces dummy "Ashraful Alam" in the executive committee (with his own photo, `member-shafiul-islam`, grade none — cut-out on light background) and as STR's representative in the corporate directory (EN + KO "STR Solutions Ltd 대표이사"). Stock portrait `member-portrait-09` deleted so it is no longer credited.

71. **Editor model (Phase 2.3):**
    - Draft lives on the ContentDocument (`draft { en, ko, savedAt, savedBy, note }`); the site never reads it. Editors (`content.edit`) save drafts; admins (`content.publish`) publish. Publish takes what's on screen (saved or not).
    - Optimistic lock: every write is filtered by `draftRev` (+ `version` on publish); a stale editor gets "Someone else saved…" + Reload, never a silent overwrite.
    - First publish of a seeded doc also stores the original as a version ("Original (seeded from the code files)"), so the code-file content is always restorable. Restore = copy into the draft, never straight to live.
    - KO is stored partial (empty → falls back to English); arrays align by index, so reorder/remove on the English tab is applied to KO in the same click. KO tab never adds/reorders.
    - Validation is server-side from the same schema; errors come back as `{ "en.primary.2.label": msg }` and highlight the field + a count on the tab. Also enforced on every save: hrefs = `/path`, `/path#x`, `https://…`, `mailto:`, `tel:` only (no `javascript:`, `//host`, plain http); every `image`/`images`/`logo` id must exist in the library.
    - Publish → `updateTag(content:<key>)` + `updateTag(media)` (a freshly uploaded image must resolve). Upload route now `revalidateTag(media, "max")`.
    - Media usage (delete guard) also counts unpublished drafts.
72. **`export const instant = false`** on admin pages that read `params`/`searchParams` (dashboard, media, media/[key], pages/[key], history): Next 16.4's dev-only instant-navigation check otherwise shows an overlay error ("encountered URL data…"). Verified: page-level export silences it, root-layout export does not. Add it to every new admin page that reads params/searchParams.
74. **No public draft preview yet:** reading `draftMode()` inside the content getters would make every public page request-time (losing the static shells / Lighthouse 90+), and `"use cache"` loaders can't read it. Option for later: a separate `/admin/preview/<key>` route that renders the page components with the draft (needs the page components to accept data instead of calling getters). Until then: History shows which fields differ, and publishing is reversible (restore → publish).
75. **Schema extras added in 2.3:** `f.paragraphs` (string[] of textareas), `f.slug` (lowercase key pattern), `pattern` on text, nullable `select` / `number` (empty → null), document `check(en)` (unique keys: membership tiers, members directory categories, contact subjects, legal anchors, taxonomy keys) and `adapter` (taxonomies: form `{ items }` ↔ stored `en` array + `ko` key→label map; `toForm()` on load, `adapter.save` after validation). Hrefs may also be in-page anchors (`#intro`).
76. Every schema was round-trip-tested against its real content (EN + KO): validate → save gives back the same document (only `undefined` optional fields become `null`, which the components already treat as empty). **When content files gain a field, add it to the schema** (an undescribed key is kept but not editable; a KO key the schema doesn't mark `t` makes the Korean save fail with "can't be translated").
77. **Collections permissions:** `content.edit` creates items (always unpublished) and edits unpublished ones; editing a live item, publish/unpublish, reorder and delete need `content.publish`. Saving a live item updates the site at once (no draft/history for items — the audit log keeps before/after). Slug/key is locked after creation (it is the URL). Events' category and posts' type must exist in their taxonomy (checked on save). New events have `status` "upcoming"; set "past" by hand (decision 20). Home "What's on" no longer crashes on an upcoming event without an RSVP link.
78. **Forms:** client validation stays for instant feedback; the server re-validates with the same rules and answers error KEYS that the client maps to its translated messages (`forms.failed`, `forms.tooMany` added to both dictionaries). Membership category must be a current tier key; contact subject a current subject value. Limits: 5 / hour / IP / form, 3 / hour / email. Honeypot hits get a fake success. IPs are stored only as a salted hash. Email is sent with `after()` (never delays the visitor) and its result is shown on the submission. If SMTP isn't configured everything still lands in the inbox.
79. **Retention (matches the privacy notice):** contact messages 2 years, declined applications 12 months, spam 30 days (MongoDB TTL on `expireAt`, reset on every status change); accepted (“Done”) applications are kept. CSV export = admins only, audited, formula-injection safe, UTF-8 BOM for Excel/Korean.
80. **Users:** temporary passwords are shown once on screen (never emailed or stored in plain text) and force a password change. Admins can't create/edit super admins; nobody edits their own role/status; the last active super admin can't be demoted/disabled. Role/status change and reset bump `tokenVersion` + revoke all sessions.
81. **System settings in proxy.js:** read from MongoDB at most every 30 s per process, 1.5 s timeout, 30 s back-off when the DB is down (the site then runs without switches). Order: redirect (paths without a dot only — `.html` etc. go in nginx) → maintenance (503 + Retry-After; anyone with a valid admin access cookie passes) → `X-Robots-Tag: noindex` when "hide from search engines" is on. Saving Settings clears the cache in that process; other processes catch up within 30 s.
82. **Security headers** (`next.config.mjs`, all routes): nosniff, Referrer-Policy, X-Frame-Options SAMEORIGIN (admin keeps DENY from the gate), Permissions-Policy, `poweredByHeader: false`; production only: CSP (`'unsafe-inline'` scripts because pages are prerendered — no nonces; images only same-origin through `/_next/image`; Google Maps iframe allowed) and HSTS when `SITE_URL` is https. Verified in Chrome on a production build: no CSP violations on home (with loader), membership, events, news, gallery, members, /ko, contact (map loaded), admin login.
83. **Phase 2 items intentionally not built:** 2FA (Sifat), Google site verification field (use the DNS TXT method in Search Console), per-page OG images (the generated default is used everywhere), public draft preview (decision 74), invite emails (temporary password is handed over in person).
73. Sidebar: "Pages & settings" (`/admin/pages`) replaces the separate Pages/Navigation placeholders — Navigation and Site settings are entries in that list.

## Open items (waiting on client/Sifat)
- **Real member list for `/members`** — office bearers (with ranks), executive committee, directory by category, portraits, and each member's consent to be listed. Everything there now is dummy.
- **Korean (KO) copy is fully drafted** (Claude): a native Korean speaker (club member) must proofread `content/ko/*` and `lib/i18n/dictionaries/ko.js` before launch. Legal pages also need the club's legal adviser.
- **Korean web font (step 24g):** Hahmlet ships Hangul but the full file is large (MBs); options: subset Hahmlet to the Hangul actually used, or Pretendard / Noto Sans KR for body. Until then Korean uses OS fonts.
- Logo as SVG or high-res transparent PNG.
- Member companies: website URLs (only STR has one), a larger Parkscene logo, exact brand spelling (e.g. "nexoIT Solution" casing). Logos for all 10 are in.
- President's real message for the homepage quote, his company/title and Hangul name spelling (name + portrait confirmed: Chongwan Park). Rest of the committee list still needed.
- Original high-res photos (not WhatsApp-compressed), especially the club space at Rupayan Millennium Square.
- Club phone, email and social links (`content/site.js` has them as `null`).
- **Draft copy to confirm/replace** (`draft: true` in `content/home.js`): the featured event (12 Dec 2026, Winter Session), membership tiers, the President's quote, two clubhouse space descriptions.
- Committee names (About page shows "To be confirmed"), real event calendar, tier fees, membership process — all `draft: true`.
- Logo is a raster cut-out (324px). Ask the club for the SVG / original artwork for crisp large sizes.

## Phase 2 — decisions/inputs still needed
- MongoDB host (Atlas vs on the VPS) → just `MONGODB_URI`; code is the same.
- Image storage: DECIDED — VPS disk via Node `fs` at `MEDIA_DIR` (VPS: `/var/www/kbbcc/storage/media`, local: `./storage/media`), served by a route handler. **Multer is not used:** it is Express middleware and doesn't fit Next route handlers/Server Actions; `request.formData()` gives the same `File` objects natively.
- Dependencies: `sharp` (2.2) and `nodemailer` (2.4) approved + added; no others pending.
- Who gets accounts and which role.
- Secretariat email for form notifications (`MAIL_INBOX_TO`) + SMTP account (Gmail App Password).
- **Phase 3 (e-commerce) inputs:** what "connected to B&F's Kmarket.com" means (API? product feed? shared login?), payment gateway (SSLCommerz / bKash / Stripe?), B2B pricing rules, who manages orders.
- Real domain for the VPS launch → `SITE_URL`.
- Companies are migrated (`ContentEntry` kind `companies`); logo upload + order + url editing comes with 2.4's CRUD.
- 2.4 collections (events, posts, companies, and members as a real collection) reuse the same field builders + validation for one item; they need a list/CRUD UI and `ContentEntry` ordering/publish instead of the singleton draft flow.

## Known caveats
- Unknown event/news slugs (`/events/xyz`) stream the not-found UI with status 200 (Partial Prerender fallback) — pre-existing Next behaviour, not caused by i18n. Fine for now; revisit with Phase 2 data.
- `.next/kbbcc-src.tgz` is a throwaway source snapshot used for browser testing; it is inside the gitignored build folder and disappears on the next `next build`/clean.
- Lockfile was edited surgically to add only gsap + lenis (a Linux npm 10 would drop the `libc` fields your Windows npm writes). Run `npm install` once on Windows to confirm it is a no-op.
- `node_modules` was installed on Windows; build/lint must be run on Sifat's machine (`npm run build`, `npm run lint`).
- **Phase 2.4/2.5 verified without MongoDB:** build + lint clean; all 22 collection items (6 events, 6 posts, 10 companies) round-trip through their schemas (only empty optional fields become null/[]); post block rules + bad dates rejected; contact form submits for real through the Server Action and shows the translated "could not be sent" message when the DB is unreachable; SMTP send tested against a local SMTP server (two recipients, header injection in subject/reply-to neutralised); redirect matching, maintenance HTML escaping, temporary passwords unit-checked; CSP checked in Chrome (see decision 82); post editor (block types), settings and new-user forms rendered in Chrome via a temporary harness (deleted; fixed: long list titles overflowed — fieldsets now `min-w-0`). **On Sifat's machine with Atlas:** `npm run db:setup` (Submission + SystemSetting indexes) → submit both forms on the site → Inbox → status/note/CSV → Events: new event → publish → `/events` → Users: create an editor, sign in as them in a private window (forced password change) → Settings: maintenance on (private window shows the notice, you still see the site) → off; add a redirect → test it.
- **Phase 2.3 steps 2–9 verified without MongoDB:** build + lint clean; all 11 schemas round-trip their real EN + KO content; 15 negative cases (duplicate taxonomy/subject/anchor keys, bad slug, bad country, number out of range, fixed list shortened, too few images, KO overriding an image/key, empty paragraph dropped) give the right field errors; Home, Members, Event categories (EN + KO) and Legal editors rendered in headless Chrome via a temporary harness (deleted). On Sifat's machine: edit one field per page → Publish → check the page (EN + `/ko`).
- **Phase 2.3 step 1 verified without MongoDB:** build + lint clean; validator unit-checked against the real navigation + site documents (round-trip identical, KO unchanged) and 12 bad inputs (javascript:/`//host`/http hrefs, empty required label, KO overriding an href, >8 menu items, missing/injected image ids, bad email); list-op alignment EN↔KO incl. short KO arrays; editor UI rendered in headless Chrome through a temporary harness (EN tab, KO tab after a reorder shows the right Korean label, media picker dialog) — harness deleted. **On Sifat's machine:** `npm run db:setup` (new ContentVersion index) → `/admin/pages` → Navigation → rename a menu item → Save draft (site unchanged) → Publish (header changes) → History → Restore the original → Publish.
- **Phase 2.2 was also verified without a live MongoDB** (none reachable from the sandbox): build + lint clean; site renders from the static fallback with an unreachable `MONGODB_URI`; `/members` + `/ko/members` show MD Shafiul Islam; sharp pipeline unit-checked (EXIF rotate 4000×3000 → 1920×2560, metadata stripped, PNG alpha, SVG/HTML-as-JPG/tiny/truncated/81 MP bomb all refused with clear messages); file-name guard (traversal, other extensions, upper case refused); `/media` route 200 / 404 / 304 + headers; image optimizer serves `/media/*`; upload API 403 cross-site, 401 signed-out. **On Sifat's machine with Atlas:** `db:setup` → `db:seed-content` → dashboard shows Database → upload a JPEG → edit alt/focal point → check the site updates → try deleting a used image (refused) and an unused upload (file removed from `storage/media`).
- **Phase 2.1 was verified without a live MongoDB** (no Mongo binary reachable from the sandbox): build + lint clean, unit checks (JWT sign/verify/tamper, open-redirect guard, password policy, RBAC, env parsing) and HTTP checks with `next start` (gate redirect chain, refresh 401/403, cookie clearing, login page, noindex, site routes unchanged). The sign-in → dashboard → change password → sign out flow must be tested on Sifat's machine with a real DB (steps in the 2.1 report).
- Lockfile for the 2.1 deps was regenerated with **npm 11** `--package-lock-only` (keeps the `libc` fields; diff = additions only). `npm install` on Windows should be a no-op apart from installing the new packages.
- `scripts/*.mjs` import the `.js` models through Node's ESM syntax detection (package has no `"type": "module"`); Node prints a one-line "Reparsing as ES module" warning — harmless.
- `AGENTS.md` is auto-generated by `next dev` — read `node_modules/next/dist/docs/` before using any Next API.
