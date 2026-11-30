import Image from "next/image";
import Link from "next/link";
import { SOURCE_LABELS } from "@/components/admin/media/labels";
import MediaUploader from "@/components/admin/media/MediaUploader";
import { Alert, Badge, PageHeader, buttonClass } from "@/components/admin/ui";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { getEnv } from "@/lib/server/env";
import { listMedia } from "@/lib/server/media/library";
import { buildMediaUsageIndex } from "@/lib/server/media/usage";
import { MEDIA_SOURCES } from "@/lib/server/models/Media";

export const metadata = { title: "Media library" };

// Reads the session + URL per request: admin navigations block on the server by design
// (silences the dev-only instant-navigation warning about params/searchParams).
export const instant = false;

const one = (v) => (Array.isArray(v) ? v[0] : v);

export default async function MediaPage({ searchParams }) {
    const user = await requirePermission("media.read");
    const sp = await searchParams;
    const q = one(sp.q)?.slice(0, 80) ?? "";
    const source = MEDIA_SOURCES.includes(one(sp.source)) ? one(sp.source) : "";
    const missingAlt = one(sp.alt) === "missing";
    const page = Number.parseInt(one(sp.page) ?? "1", 10) || 1;
    const deleted = one(sp.deleted);

    const [{ items, total, pages, page: current }, usage] = await Promise.all([
        listMedia({ q, source, missingAlt, page }),
        buildMediaUsageIndex(),
    ]);
    const filtered = Boolean(q || source || missingAlt);
    const pageHref = (n) => {
        const params = new URLSearchParams({ ...(q && { q }), ...(source && { source }), ...(missingAlt && { alt: "missing" }), page: String(n) });
        return `/admin/media?${params}`;
    };

    return (
        <>
            <PageHeader
                title="Media library"
                description="Every image the website can show. Uploads are converted to WebP, resized to 2560px at most and stripped of camera/GPS data."
            />

            {deleted ? (
                <Alert tone="success" className="mb-6">
                    Image “{deleted}” deleted.
                </Alert>
            ) : null}

            {can(user.role, "media.upload") ? <MediaUploader maxMb={getEnv().MEDIA_MAX_UPLOAD_MB} /> : null}

            <form role="search" className="mt-8 mb-5 flex flex-wrap items-end gap-3" action="/admin/media">
                <div className="min-w-56 flex-1">
                    <label htmlFor="media-q" className="mb-1.5 block text-sm font-medium text-ink">
                        Search
                    </label>
                    <input
                        id="media-q"
                        name="q"
                        type="search"
                        defaultValue={q}
                        placeholder="Name, alt text, photographer…"
                        className="block h-10 w-full rounded-md border border-line bg-panel px-3 text-[15px] text-ink placeholder:text-ink-3 hover:border-line-strong focus:border-primary focus:outline-none"
                    />
                </div>
                <div>
                    <label htmlFor="media-source" className="mb-1.5 block text-sm font-medium text-ink">
                        Source
                    </label>
                    <select
                        id="media-source"
                        name="source"
                        defaultValue={source}
                        className="block h-10 rounded-md border border-line bg-panel px-3 text-[15px] text-ink hover:border-line-strong focus:border-primary focus:outline-none"
                    >
                        <option value="">All sources</option>
                        {MEDIA_SOURCES.map((s) => (
                            <option key={s} value={s}>
                                {SOURCE_LABELS[s]}
                            </option>
                        ))}
                    </select>
                </div>
                <label className="flex h-10 items-center gap-2 text-sm text-ink-2">
                    <input type="checkbox" name="alt" value="missing" defaultChecked={missingAlt} className="size-4 accent-primary" />
                    Missing alt text
                </label>
                <button type="submit" className={buttonClass("secondary")}>
                    Apply
                </button>
                {filtered ? (
                    <Link href="/admin/media" className={buttonClass("ghost")}>
                        Clear
                    </Link>
                ) : null}
            </form>

            <p className="mb-4 text-[13px] text-ink-3" aria-live="polite">
                {total} image{total === 1 ? "" : "s"}
                {filtered ? " match" : " in the library"}
                {pages > 1 ? ` · page ${current} of ${pages}` : ""}
            </p>

            {items.length ? (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {items.map((m) => {
                        const uses = usage.get(m.key)?.length ?? 0;
                        return (
                            <li key={m.key} className="group overflow-hidden rounded-md border border-line bg-panel transition-shadow focus-within:shadow-pop hover:shadow-pop">
                                <Link href={`/admin/media/${m.key}`} className="block focus:outline-none">
                                    <div className="relative aspect-[4/3] bg-sunken">
                                        <Image
                                            src={m.src}
                                            alt=""
                                            fill
                                            sizes="(min-width: 1024px) 260px, (min-width: 640px) 33vw, 50vw"
                                            quality={60}
                                            className="object-cover"
                                            style={{ objectPosition: m.objectPosition }}
                                            {...(m.blurDataURL ? { placeholder: "blur", blurDataURL: m.blurDataURL } : {})}
                                        />
                                    </div>
                                    <div className="space-y-1.5 px-3 py-2.5">
                                        <p className="truncate text-[13px] font-medium text-ink group-hover:underline">{m.alt.en || m.key}</p>
                                        <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-ink-3">
                                            <Badge>{SOURCE_LABELS[m.source]}</Badge>
                                            {uses ? <Badge tone="primary">Used ×{uses}</Badge> : <Badge>Unused</Badge>}
                                            {!m.alt.en ? <Badge tone="warning">No alt</Badge> : null}
                                            <span className="tabular-nums">
                                                {m.width}×{m.height}
                                            </span>
                                        </p>
                                    </div>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <div className="rounded-md border border-dashed border-line-strong px-6 py-12 text-center">
                    {filtered ? (
                        <p className="text-ink-2">No images match these filters.</p>
                    ) : (
                        <>
                            <p className="font-medium text-ink">The library is empty.</p>
                            <p className="mx-auto mt-1.5 max-w-lg text-[14px] text-ink-3">
                                The website is still showing the images from the code. Import them once with{" "}
                                <code className="rounded-sm bg-sunken px-1 py-0.5 text-ink-2">npm run db:seed-content</code>, then upload new ones here.
                            </p>
                        </>
                    )}
                </div>
            )}

            {pages > 1 ? (
                <nav aria-label="Pages" className="mt-8 flex items-center justify-between">
                    {current > 1 ? (
                        <Link href={pageHref(current - 1)} className={buttonClass("secondary")}>
                            ← Newer
                        </Link>
                    ) : (
                        <span />
                    )}
                    {current < pages ? (
                        <Link href={pageHref(current + 1)} className={buttonClass("secondary")}>
                            Older →
                        </Link>
                    ) : null}
                </nav>
            ) : null}
        </>
    );
}
