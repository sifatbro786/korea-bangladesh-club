import Link from "next/link";
import { Badge, PageHeader, Panel, buttonClass } from "@/components/admin/ui";
import { requirePermission } from "@/lib/server/auth/dal";
import { ROLE_LABELS, can } from "@/lib/server/auth/roles";
import { listUsers } from "@/lib/server/users";

// Reads the session cookie per request: admin navigations block on the server by design
// (silences Next 16.4's dev-only instant-navigation check — HANDOVER decision 72).
export const instant = false;

export const metadata = { title: "Users" };

const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function UsersPage() {
    const actor = await requirePermission("users.read");
    const users = await listUsers();
    return (
        <>
            <PageHeader
                title="Users"
                description="Who can sign in to the console, and what they can do."
                actions={
                    can(actor.role, "users.manage") ? (
                        <Link href="/admin/users/new" className={buttonClass("primary")}>
                            New user
                        </Link>
                    ) : null
                }
            />
            <Panel>
                <ul className="divide-y divide-line">
                    {users.map((u) => (
                        <li key={u.id}>
                            <Link href={`/admin/users/${u.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-sunken/60">
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[15px] font-medium text-ink">
                                        {u.name}
                                        {u.id === actor.id ? <span className="font-normal text-ink-3"> (you)</span> : null}
                                    </span>
                                    <span className="block truncate text-[13px] text-ink-3">{u.email}</span>
                                </span>
                                <Badge tone="primary">{ROLE_LABELS[u.role]}</Badge>
                                {u.status === "disabled" ? <Badge tone="danger">Disabled</Badge> : null}
                                {u.mustChangePassword ? <Badge tone="warning">Temporary password</Badge> : null}
                                <span className="w-44 shrink-0 text-right text-[13px] tabular-nums text-ink-3">{u.lastLoginAt ? dateTime.format(new Date(u.lastLoginAt)) : "Never signed in"}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </Panel>
        </>
    );
}
