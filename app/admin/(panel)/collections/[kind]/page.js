import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { Alert, Badge, PageHeader, Panel, buttonClass } from "@/components/admin/ui";
import { getEntrySchema } from "@/lib/content-schemas/entries";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { listEntries, listMediaOptions } from "@/lib/server/content-admin";
import { entryRowAction } from "../actions";

export const metadata = { title: "Collection" };

// Reads the session + URL per request (see HANDOVER decision 72).
export const instant = false;

const dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const rowBtn = "h-8 px-2.5 text-[13px]";

export default async function CollectionPage({ params, searchParams }) {
    const user = await requirePermission("content.read");
    const { kind } = await params;
    const schema = getEntrySchema(kind);
    if (!schema) notFound();
    const sp = await searchParams;

    const [items, media] = await Promise.all([listEntries(kind), listMediaOptions()]);
    const mediaMap = new Map(media.map((m) => [m.key, m]));
    const canEdit = can(user.role, "content.edit");
    const canPublish = can(user.role, "content.publish");
    const thumbOf = (en) => mediaMap.get(en?.image ?? en?.logo);

    return (
        <>
            <PageHeader
                title={schema.label}
                description={
                    schema.ordered
                        ? "Shown on the site in this order. New items start unpublished."
                        : "The site sorts these by date. New items start unpublished; only published items appear on the website."
                }
                actions={
                    canEdit ? (
                        <Link href={`/admin/collections/${kind}/new`} className={buttonClass("primary")}>
                            New {schema.itemName}
                        </Link>
                    ) : null
                }
            />

            {sp.deleted ? (
                <Alert tone="success" className="mb-6">
                    Deleted “{String(sp.deleted)}”.
                </Alert>
            ) : null}

            <Panel>
                {items.length ? (
                    <ul className="divide-y divide-line">
                        {items.map((item, i) => {
                            const thumb = thumbOf(item.en);
                            const title = item.en?.[schema.titleField] || item.key;
                            return (
                                <li key={item.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                                    <span className="relative block h-12 w-16 shrink-0 overflow-hidden rounded-sm bg-sunken">
                                        {thumb ? <Image src={thumb.src} alt="" fill sizes="64px" quality={60} className={kind === "companies" ? "object-contain p-1" : "object-cover"} /> : null}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <Link href={`/admin/collections/${kind}/${item.key}`} className="block truncate text-[15px] font-medium text-ink hover:underline">
                                            {title}
                                        </Link>
                                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
                                            {item.published ? <Badge tone="success">Published</Badge> : <Badge tone="warning">Unpublished</Badge>}
                                            {item.en?.status ? <Badge>{item.en.status === "upcoming" ? "Upcoming" : "Past"}</Badge> : null}
                                            {item.en?.date ? <span className="tabular-nums">{dateFmt.format(new Date(`${item.en.date}T00:00:00Z`))}</span> : null}
                                            {item.en?.category || item.en?.type ? <span>{item.en.category ?? item.en.type}</span> : null}
                                            {item.en?.draft ? <span title="Placeholder copy from the build — replace before launch">· placeholder</span> : null}
                                        </p>
                                    </div>
                                    {canPublish ? (
                                        <form action={entryRowAction} className="flex shrink-0 items-center gap-1">
                                            <input type="hidden" name="kind" value={kind} />
                                            <input type="hidden" name="key" value={item.key} />
                                            {schema.ordered ? (
                                                <>
                                                    <button type="submit" name="intent" value="up" disabled={i === 0} className={buttonClass("ghost", rowBtn)} aria-label={`Move “${title}” up`}>
                                                        ↑
                                                    </button>
                                                    <button type="submit" name="intent" value="down" disabled={i === items.length - 1} className={buttonClass("ghost", rowBtn)} aria-label={`Move “${title}” down`}>
                                                        ↓
                                                    </button>
                                                </>
                                            ) : null}
                                            <button type="submit" name="intent" value={item.published ? "unpublish" : "publish"} className={buttonClass("secondary", rowBtn)}>
                                                {item.published ? "Unpublish" : "Publish"}
                                            </button>
                                            <ConfirmButton name="intent" value="delete" className={`${rowBtn} hover:text-danger`} message={`Delete “${title}”? This can't be undone.`}>
                                                Delete
                                            </ConfirmButton>
                                        </form>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <p className="px-5 py-10 text-center text-ink-3">
                        Nothing here yet{items.length === 0 ? " — or the content isn't in the database yet (npm run db:seed-content)." : "."}
                    </p>
                )}
            </Panel>
        </>
    );
}
