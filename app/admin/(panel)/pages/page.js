import Link from "next/link";
import { Alert, Badge, PageHeader, Panel } from "@/components/admin/ui";
import { CONTENT_SCHEMAS } from "@/lib/content-schemas";
import { DOCUMENT_LABELS } from "@/content/sources";
import { requirePermission } from "@/lib/server/auth/dal";
import { listContentDocuments } from "@/lib/server/content-admin";

// Reads the session cookie per request: admin navigations block on the server by design
// (silences Next 16.4's dev-only instant-navigation check — HANDOVER decision 72).
export const instant = false;

export const metadata = { title: "Pages" };

const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const when = (iso) => (iso ? dateTime.format(new Date(iso)) : null);

export default async function PagesIndex() {
    await requirePermission("content.read");
    const docs = await listContentDocuments();
    const byKey = new Map(docs.map((d) => [d.key, d]));
    const keys = Object.keys(DOCUMENT_LABELS);

    return (
        <>
            <PageHeader title="Pages" description="Edit the website's pages and settings in English and Korean. Changes stay in a draft until they are published." />

            {!docs.length ? (
                <Alert tone="warning" className="mb-6">
                    The content isn&rsquo;t in the database yet. Run <code>npm run db:seed-content</code> once, then come back.
                </Alert>
            ) : null}

            <Panel>
                <ul className="divide-y divide-line">
                    {keys.map((key) => {
                        const doc = byKey.get(key);
                        const schema = CONTENT_SCHEMAS[key];
                        const editable = Boolean(schema && doc);
                        return (
                            <li key={key} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
                                <div className="min-w-0 flex-1">
                                    {editable ? (
                                        <Link href={`/admin/pages/${key}`} className="text-[15px] font-medium text-ink hover:underline">
                                            {DOCUMENT_LABELS[key]}
                                        </Link>
                                    ) : (
                                        <span className="text-[15px] font-medium text-ink-2">{DOCUMENT_LABELS[key]}</span>
                                    )}
                                    <p className="mt-0.5 text-[13px] text-ink-3">{schema?.description ?? "Editor arrives in a later step of Phase 2.3."}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
                                    {doc?.draft ? (
                                        <Badge tone="warning">
                                            Draft{doc.draft.savedBy ? ` · ${doc.draft.savedBy}` : ""}
                                            {doc.draft.savedAt ? ` · ${when(doc.draft.savedAt)}` : ""}
                                        </Badge>
                                    ) : null}
                                    {doc ? (
                                        <span className="tabular-nums">
                                            v{doc.version}
                                            {doc.publishedAt ? ` · published ${when(doc.publishedAt)}${doc.publishedBy ? ` by ${doc.publishedBy}` : ""}` : " · from the code files"}
                                        </span>
                                    ) : (
                                        <Badge>Not imported</Badge>
                                    )}
                                    {!schema ? <Badge>Coming soon</Badge> : null}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </Panel>
        </>
    );
}
