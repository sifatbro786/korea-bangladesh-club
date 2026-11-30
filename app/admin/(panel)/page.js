import { auditLabel } from "@/components/admin/audit-labels";
import { Alert, Badge, PageHeader, Panel, buttonClass } from "@/components/admin/ui";
import { listAudit } from "@/lib/server/audit";
import { requirePermission } from "@/lib/server/auth/dal";
import { ROLE_LABELS, can } from "@/lib/server/auth/roles";
import { listContentDocuments } from "@/lib/server/content-admin";
import { contentStatus } from "@/lib/server/content-store";
import { submissionCounts } from "@/lib/server/inbox";
import Link from "next/link";
import { refreshSiteAction } from "./actions";

export const metadata = { title: "Dashboard" };

// Reads the session + URL per request: admin navigations block on the server by design
// (silences the dev-only instant-navigation warning about params/searchParams).
export const instant = false;

const TZ = "Asia/Dhaka";
const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function greeting() {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(new Date()));
    return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/** What's live and what's next — mirrors HANDOVER.md's Phase 2 plan. */
const ROADMAP = [
    { phase: "2.1", title: "Sign-in, sessions, roles, audit trail", done: true },
    { phase: "2.2", title: "Media library + content moved to MongoDB", done: true },
    { phase: "2.3", title: "Edit every page (English + Korean), drafts, history", done: true },
    { phase: "2.4", title: "Events, news, members, membership & contact inbox", done: true },
    { phase: "2.5", title: "Users, audit viewer, settings, security hardening", done: true },
];

export default async function DashboardPage({ searchParams }) {
    const user = await requirePermission("dashboard.view");
    const seeAll = can(user.role, "audit.read");
    const canInbox = can(user.role, "inbox.read");
    const [activity, status, sp, inbox, docs] = await Promise.all([
        listAudit({ actorId: seeAll ? undefined : user.id, limit: 8 }),
        contentStatus(),
        searchParams,
        canInbox ? submissionCounts() : {},
        listContentDocuments(),
    ]);
    const drafts = docs.filter((d) => d.draft);
    const attention = [
        canInbox && inbox.new ? { href: "/admin/inbox?status=new", text: `${inbox.new} new form submission${inbox.new === 1 ? "" : "s"}` } : null,
        canInbox && inbox.in_progress ? { href: "/admin/inbox?status=in_progress", text: `${inbox.in_progress} submission${inbox.in_progress === 1 ? "" : "s"} in progress` } : null,
        drafts.length ? { href: "/admin/pages", text: `${drafts.length} page draft${drafts.length === 1 ? "" : "s"} waiting to be published` } : null,
    ].filter(Boolean);
    const seeded = Boolean(status.seededAt);

    return (
        <>
            <PageHeader title={`${greeting()}, ${user.name.split(/\s+/)[0]}.`} description="Here is what's happening in the console." />

            {sp.refreshed ? (
                <Alert tone="success" className="mb-6">
                    Public site refreshed — pages re-read the database on their next visit.
                </Alert>
            ) : null}

            <Panel title="Needs attention" className="mb-6">
                {attention.length ? (
                    <ul className="divide-y divide-line">
                        {attention.map((a) => (
                            <li key={a.href}>
                                <Link href={a.href} className="flex items-center justify-between px-5 py-3 text-[14px] text-ink hover:bg-sunken/60">
                                    {a.text}
                                    <span aria-hidden="true" className="text-ink-3">
                                        →
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="px-5 py-4 text-[14px] text-ink-3">Nothing waiting — inbox and drafts are clear.</p>
                )}
            </Panel>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                <Panel title="Recent activity" description={seeAll ? "Everyone, newest first" : "Your account, newest first"}>
                    {activity.length ? (
                        <ul className="divide-y divide-line">
                            {activity.map((entry) => (
                                <li key={entry.id} className="flex items-start gap-4 px-5 py-3">
                                    <span
                                        aria-hidden="true"
                                        className={`mt-2 size-1.5 shrink-0 rounded-full ${entry.status === "failure" ? "bg-danger" : "bg-success"}`}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[14px] text-ink">
                                            {auditLabel(entry)}
                                            {entry.status === "failure" ? <span className="sr-only"> (failed)</span> : null}
                                        </p>
                                        <p className="truncate text-[13px] text-ink-3">
                                            {entry.actor ? entry.actor.name ?? entry.actor.email : entry.target?.label ?? "Unknown"} · {entry.ip ?? "—"}
                                        </p>
                                    </div>
                                    <time dateTime={entry.createdAt} className="shrink-0 text-[13px] tabular-nums text-ink-3">
                                        {dateTime.format(new Date(entry.createdAt))}
                                    </time>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="px-5 py-8 text-ink-3">No activity yet.</p>
                    )}
                </Panel>

                <div className="space-y-6">
                    <Panel
                        title="Website content"
                        description={seeded ? `In MongoDB since ${dateTime.format(new Date(status.seededAt))}` : "Still served from the code files"}
                    >
                        <dl className="space-y-3 px-5 py-4 text-[14px]">
                            <div className="flex justify-between gap-4">
                                <dt className="text-ink-3">Source</dt>
                                <dd>{seeded ? <Badge tone="success">Database</Badge> : <Badge tone="warning">Static files</Badge>}</dd>
                            </div>
                            <div className="flex justify-between gap-4">
                                <dt className="text-ink-3">Pages & settings</dt>
                                <dd className="tabular-nums text-ink">
                                    {status.documents} / {status.expectedDocuments}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-4">
                                <dt className="text-ink-3">Events, posts, companies</dt>
                                <dd className="tabular-nums text-ink">{status.entries}</dd>
                            </div>
                            <div className="flex justify-between gap-4">
                                <dt className="text-ink-3">Images</dt>
                                <dd className="tabular-nums text-ink">
                                    {status.media} <span className="text-ink-3">({status.uploads} uploaded)</span>
                                </dd>
                            </div>
                        </dl>
                        {!seeded ? (
                            <p className="border-t border-line px-5 py-3 text-[13px] text-ink-3">
                                Import once with <code className="rounded-sm bg-sunken px-1 py-0.5 text-ink-2">npm run db:seed-content</code>.
                            </p>
                        ) : null}
                        {can(user.role, "content.publish") ? (
                            <form action={refreshSiteAction} className="border-t border-line px-5 py-3">
                                <button type="submit" className={buttonClass("secondary", "h-9 w-full")}>
                                    Refresh public site
                                </button>
                            </form>
                        ) : null}
                    </Panel>

                    <Panel title="Your account">
                        <dl className="space-y-3 px-5 py-4 text-[14px]">
                            <div className="flex justify-between gap-4">
                                <dt className="text-ink-3">Role</dt>
                                <dd>
                                    <Badge tone="primary">{ROLE_LABELS[user.role]}</Badge>
                                </dd>
                            </div>
                            <div className="flex justify-between gap-4">
                                <dt className="text-ink-3">Email</dt>
                                <dd className="truncate text-ink">{user.email}</dd>
                            </div>
                        </dl>
                    </Panel>

                    <Panel title="Build progress">
                        <ol className="space-y-3 px-5 py-4">
                            {ROADMAP.map((step) => (
                                <li key={step.phase} className="flex gap-3 text-[14px]">
                                    <span className={`w-7 shrink-0 tabular-nums ${step.done ? "text-success" : "text-ink-3"}`}>{step.phase}</span>
                                    <span className={step.done ? "text-ink" : "text-ink-2"}>
                                        {step.title}
                                        {step.done ? <span className="sr-only"> (done)</span> : null}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </Panel>
                </div>
            </div>
        </>
    );
}
