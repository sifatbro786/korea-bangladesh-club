import Link from "next/link";
import { notFound } from "next/navigation";
import ContentEditor from "@/components/admin/content/ContentEditor";
import { Alert, Badge, PageHeader, buttonClass } from "@/components/admin/ui";
import { getEntrySchema } from "@/lib/content-schemas/entries";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { getEntry, listMediaOptions } from "@/lib/server/content-admin";

export const metadata = { title: "Edit item" };

// Reads the session + URL per request (see HANDOVER decision 72).
export const instant = false;

export default async function EditEntryPage({ params, searchParams }) {
    const user = await requirePermission("content.read");
    const { kind, key } = await params;
    const schema = getEntrySchema(kind);
    if (!schema) notFound();
    const [item, media, sp] = await Promise.all([getEntry(kind, key), listMediaOptions(), searchParams]);
    if (!item) notFound();

    const canPublish = can(user.role, "content.publish");
    const canEdit = can(user.role, "content.edit") && (!item.published || canPublish);
    const path = schema.path(key);

    return (
        <>
            <p className="mb-4 text-[13px]">
                <Link href={`/admin/collections/${kind}`} className="text-ink-3 hover:text-ink">
                    ← {schema.label}
                </Link>
            </p>
            <PageHeader
                title={item.en?.[schema.titleField] || key}
                actions={
                    path && item.published ? (
                        <a href={path} target="_blank" rel="noopener" className={buttonClass("secondary")}>
                            View live ↗
                        </a>
                    ) : null
                }
            />
            <p className="-mt-4 mb-8 flex items-center gap-2 text-[13px] text-ink-3">
                {item.published ? <Badge tone="success">Published</Badge> : <Badge tone="warning">Unpublished</Badge>}
                <code>{key}</code>
            </p>
            {sp.created ? (
                <Alert tone="success" className="mb-6">
                    Created. {item.published ? "It is live on the website." : "It stays hidden until it is published."}
                </Alert>
            ) : null}
            {item.published && !canPublish ? (
                <Alert tone="warning" className="mb-6">
                    This item is live. Only an admin can change it.
                </Alert>
            ) : null}

            <ContentEditor
                docKey={kind}
                initial={{ en: item.en, ko: item.ko }}
                rev={item.version}
                canEdit={canEdit}
                canPublish={canPublish}
                media={media}
                entry={{ kind, key, published: item.published }}
            />
        </>
    );
}
