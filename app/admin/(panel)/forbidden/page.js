import Link from "next/link";
import { buttonClass, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/server/auth/dal";

// Reads the session cookie per request: admin navigations block on the server by design
// (silences Next 16.4's dev-only instant-navigation check — HANDOVER decision 72).
export const instant = false;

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
