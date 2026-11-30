import Link from "next/link";
import { NewUserForm } from "@/components/admin/UserForms";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/server/auth/dal";
import { assignableRoles } from "../roles";

// Reads the session cookie per request: admin navigations block on the server by design
// (silences Next 16.4's dev-only instant-navigation check — HANDOVER decision 72).
export const instant = false;

export const metadata = { title: "New user" };

export default async function NewUserPage() {
    const actor = await requirePermission("users.manage");
    return (
        <>
            <p className="mb-4 text-[13px]">
                <Link href="/admin/users" className="text-ink-3 hover:text-ink">
                    ← Users
                </Link>
            </p>
            <PageHeader title="New user" description="A temporary password is generated; the person chooses their own at first sign-in." />
            <Panel>
                <div className="px-5 py-5">
                    <NewUserForm roles={assignableRoles(actor.role)} />
                </div>
            </Panel>
        </>
    );
}
