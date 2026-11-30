import Link from "next/link";
import { notFound } from "next/navigation";
import DeleteMediaForm from "@/components/admin/media/DeleteMediaForm";
import { SOURCE_LABELS, formatBytes } from "@/components/admin/media/labels";
import MediaEditForm from "@/components/admin/media/MediaEditForm";
import { Badge, PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { getMediaByKey } from "@/lib/server/media/library";
import { buildMediaUsageIndex } from "@/lib/server/media/usage";
import { MEDIA_KEY_PATTERN } from "@/lib/server/models/Media";

export const metadata = { title: "Image details" };

// Reads the session + URL per request: admin navigations block on the server by design
// (silences the dev-only instant-navigation warning about params/searchParams).
export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function MediaDetailPage({ params }) {
    const user = await requirePermission("media.read");
    const { key } = await params;
    if (!MEDIA_KEY_PATTERN.test(key)) notFound();

    const [media, usageIndex] = await Promise.all([getMediaByKey(key), buildMediaUsageIndex()]);
    if (!media) notFound();
    const usage = usageIndex.get(key) ?? [];

    const facts = [
        ["Id", <code key="id" className="text-[13px]">{media.key}</code>],
        ["Source", SOURCE_LABELS[media.source]],
        ["Size", `${media.width} × ${media.height}px`],
        media.file ? ["File", `${media.file.format.toUpperCase()} · ${formatBytes(media.file.bytes)}`] : null,
        media.file?.originalName ? ["Uploaded as", `${media.file.originalName} (${media.file.originalFormat?.toUpperCase()})`] : null,
        media.createdAt ? ["Added", dateTime.format(new Date(media.createdAt))] : null,
        media.updatedAt ? ["Last edited", dateTime.format(new Date(media.updatedAt))] : null,
    ].filter(Boolean);

    return (
        <>
            <p className="mb-4 text-[13px]">
                <Link href="/admin/media" className="text-ink-3 hover:text-ink">
                    ← Media library
                </Link>
            </p>
            <PageHeader title={media.alt.en || media.key} description={media.alt.en ? null : "This image has no alt text yet."} />

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                <Panel title="Details">
                    <div className="px-5 py-5">
                        <MediaEditForm media={media} canEdit={can(user.role, "media.upload")} />
                    </div>
                </Panel>

                <div className="space-y-6">
                    <Panel title="File">
                        <dl className="space-y-2.5 px-5 py-4 text-[14px]">
                            {facts.map(([label, value]) => (
                                <div key={label} className="flex justify-between gap-4">
                                    <dt className="shrink-0 text-ink-3">{label}</dt>
                                    <dd className="min-w-0 truncate text-right text-ink">{value}</dd>
                                </div>
                            ))}
                        </dl>
                        <p className="border-t border-line px-5 py-3 text-[13px]">
                            <a href={media.src} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                                Open original ↗
                            </a>
                        </p>
                    </Panel>

                    <Panel title="Where it's used" description={usage.length ? `${usage.length} place${usage.length === 1 ? "" : "s"}` : "Not used on the website"}>
                        {usage.length ? (
                            <ul className="divide-y divide-line">
                                {usage.map((u) => (
                                    <li key={`${u.label}|${u.path}`} className="px-5 py-2.5">
                                        <p className="text-[14px] text-ink">{u.label}</p>
                                        <p className="text-[12px] text-ink-3">{u.path}</p>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="px-5 py-4 text-[14px] text-ink-3">Pick it in a page editor (Phase 2.3) to show it on the site.</p>
                        )}
                    </Panel>

                    {can(user.role, "media.delete") ? (
                        <Panel title="Delete">
                            <div className="px-5 py-4">
                                {usage.length ? (
                                    <p className="text-[14px] text-ink-2">
                                        <Badge tone="warning">In use</Badge> Replace this image everywhere it&rsquo;s used before deleting it.
                                    </p>
                                ) : (
                                    <DeleteMediaForm mediaKey={media.key} isUpload={media.source === "upload"} />
                                )}
                            </div>
                        </Panel>
                    ) : null}
                </div>
            </div>
        </>
    );
}
