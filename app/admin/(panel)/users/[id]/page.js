import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessForm, ResetPasswordForm, SessionButton } from "@/components/admin/UserForms";
import { Alert, Badge, PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/server/auth/dal";
import { ROLE_LABELS, can } from "@/lib/server/auth/roles";
import { getUser, listUserSessions } from "@/lib/server/users";
import { assignableRoles } from "../roles";

export const metadata = { title: "User" };

// Reads the session + URL per request (see HANDOVER decision 72).
export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const when = (iso) => (iso ? dateTime.format(new Date(iso)) : "—");

/** "Chrome on Windows"-style label from a user agent (best effort). */
function device(ua = "") {
    const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
    const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
    return os ? `${browser} on ${os}` : browser;
}

export default async function UserPage({ params }) {
    const actor = await requirePermission("users.read");
    const { id } = await params;
    const [user, sessions] = await Promise.all([getUser(id), listUserSessions(id)]);
    if (!user) notFound();

    const self = user.id === actor.id;
    const manage = can(actor.role, "users.manage") && !(user.role === "super_admin" && actor.role !== "super_admin");
    const roles = assignableRoles(actor.role);

    return (
        <>
            <p className="mb-4 text-[13px]">
                <Link href="/admin/users" className="text-ink-3 hover:text-ink">
                    ← Users
                </Link>
            </p>
            <PageHeader title={user.name} description={user.email} />
            <p className="-mt-4 mb-8 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
                <Badge tone="primary">{ROLE_LABELS[user.role]}</Badge>
                {user.status === "disabled" ? <Badge tone="danger">Disabled</Badge> : <Badge tone="success">Active</Badge>}
                <span>Last sign-in {when(user.lastLoginAt)}{user.lastLoginIp ? ` · ${user.lastLoginIp}` : ""}</span>
            </p>

            {!manage ? (
                <Alert tone="warning" className="mb-6">
                    {user.role === "super_admin" && actor.role !== "super_admin" ? "Only a super admin can change a super admin." : "Your role can view users but not change them."}
                </Alert>
            ) : null}

            <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="Access" description={self ? "You can't change your own role or status." : "Changes sign the user out everywhere."}>
                    <div className="px-5 py-5">
                        <AccessForm user={user} roles={roles.some((r) => r.value === user.role) ? roles : [{ value: user.role, label: ROLE_LABELS[user.role] }, ...roles]} disabled={!manage || self} />
                    </div>
                </Panel>
                <Panel title="Password">
                    <div className="px-5 py-5">
                        {self ? (
                            <p className="text-[14px] text-ink-2">
                                Change your own password in <Link href="/admin/account" className="text-primary hover:underline">My account</Link>.
                            </p>
                        ) : (
                            <ResetPasswordForm userId={user.id} disabled={!manage} />
                        )}
                    </div>
                </Panel>
            </div>

            <Panel
                className="mt-6"
                title="Signed-in devices"
                description={`${sessions.length} active session${sessions.length === 1 ? "" : "s"}`}
                action={sessions.length && (manage || self) ? <SessionButton userId={user.id} label={self ? "Sign out other devices" : "Sign out everywhere"} /> : null}
            >
                {sessions.length ? (
                    <ul className="divide-y divide-line">
                        {sessions.map((s) => (
                            <li key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-3 text-[14px]">
                                <span className="min-w-0 flex-1">
                                    <span className="block text-ink">
                                        {device(s.userAgent ?? "")}
                                        {self && s.id === actor.sessionId ? <span className="text-ink-3"> · this device</span> : null}
                                    </span>
                                    <span className="block text-[13px] text-ink-3">
                                        {s.ip ?? "—"} · signed in {when(s.createdAt)} · last active {when(s.lastUsedAt)}
                                    </span>
                                </span>
                                {(manage || self) && !(self && s.id === actor.sessionId) ? <SessionButton userId={user.id} sessionId={s.id} label="Sign out" /> : null}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="px-5 py-4 text-[14px] text-ink-3">Not signed in anywhere.</p>
                )}
            </Panel>
        </>
    );
}
