import Link from "next/link";
import { buttonClass, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/server/auth/dal";

export const metadata = { title: "No access" };

export default async function ForbiddenPage() {
    await requireUser();
    return (
        <>
            <PageHeader title="You don't have access to that page" description="Your role doesn't include this section. Ask a club administrator if you need it." />
            <Link href="/admin" className={buttonClass("secondary")}>
                Back to dashboard
            </Link>
        </>
    );
}
