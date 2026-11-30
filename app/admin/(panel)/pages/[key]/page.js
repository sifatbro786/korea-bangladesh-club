import Link from "next/link";
import { notFound } from "next/navigation";
import ContentEditor from "@/components/admin/content/ContentEditor";
import { Alert, Badge, PageHeader, buttonClass } from "@/components/admin/ui";
import { getContentSchema, toForm } from "@/lib/content-schemas";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { getEditorState, listMediaOptions } from "@/lib/server/content-admin";

export const metadata = { title: "Edit page" };

// Reads the session + URL per request: admin navigations block on the server by design
// (silences the dev-only instant-navigation warning about params/searchParams).
export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const when = (iso) => (iso ? dateTime.format(new Date(iso)) : null);

export default async function EditPage({ params }) {
    const user = await requirePermission("content.read");
    const { key } = await params;
    const schema = getContentSchema(key);
    if (!schema) notFound();

    const [state, media] = await Promise.all([getEditorState(key), listMediaOptions()]);
    if (!state) {
        return (
            <>
                <PageHeader title={schema.label} />
                <Alert tone="warning">
                    This document isn&rsquo;t in the database yet. Run <code>npm run db:seed-content</code> once, then reload.
                </Alert>
            </>
        );
    }

    const { draft, published } = state;
    const status = draft ? (
        <Badge tone="warning">
            Unpublished draft{draft.savedBy ? ` by ${draft.savedBy}` : ""}
            {draft.savedAt ? ` · ${when(draft.savedAt)}` : ""}
            {draft.note ? ` · ${draft.note}` : ""}
        </Badge>
    ) : (
        <Badge tone="success">Published</Badge>
    );

    return (
        <>
            <p className="mb-4 text-[13px]">
                <Link href="/admin/pages" className="text-ink-3 hover:text-ink">
                    ← Pages
                </Link>
            </p>
            <PageHeader
                title={schema.label}
                description={schema.description}
                actions={
                    <div className="flex items-center gap-2">
                        <Link href={`/admin/pages/${key}/history`} className={buttonClass("ghost")}>
                            History
                        </Link>
                        {schema.path ? (
                            <a href={schema.path} target="_blank" rel="noopener" className={buttonClass("secondary")}>
                                View live ↗
                            </a>
                        ) : null}
                    </div>
                }
            />
            <p className="-mt-4 mb-8 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
                {status}
                <span className="tabular-nums">
                    Live: version {state.version}
                    {published.publishedAt ? ` · ${when(published.publishedAt)}${published.publishedBy ? ` by ${published.publishedBy}` : ""}` : " · imported from the code files"}
                </span>
            </p>

            <ContentEditor
                docKey={key}
                initial={toForm(schema, draft ?? published)}
                rev={state.draftRev}
                hasDraft={Boolean(draft)}
                canEdit={can(user.role, "content.edit")}
                canPublish={can(user.role, "content.publish")}
                media={media}
            />
        </>
    );
}
