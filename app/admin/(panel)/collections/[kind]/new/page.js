import Link from "next/link";
import { notFound } from "next/navigation";
import ContentEditor from "@/components/admin/content/ContentEditor";
import { PageHeader } from "@/components/admin/ui";
import { getEntrySchema } from "@/lib/content-schemas/entries";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { listMediaOptions } from "@/lib/server/content-admin";

export const metadata = { title: "New item" };

// Reads the session + URL per request (see HANDOVER decision 72).
export const instant = false;

export default async function NewEntryPage({ params }) {
    const user = await requirePermission("content.edit");
    const { kind } = await params;
    const schema = getEntrySchema(kind);
    if (!schema) notFound();
    const media = await listMediaOptions();

    return (
        <>
            <p className="mb-4 text-[13px]">
                <Link href={`/admin/collections/${kind}`} className="text-ink-3 hover:text-ink">
                    ← {schema.label}
                </Link>
            </p>
            <PageHeader title={`New ${schema.itemName}`} description="Fill in English first; the Korean tab can be done now or later." />
            <ContentEditor
                docKey={kind}
                initial={{ en: schema.newItem(), ko: {} }}
                rev={0}
                canEdit
                canPublish={can(user.role, "content.publish")}
                media={media}
                entry={{ kind, key: null, published: false }}
            />
        </>
    );
}
