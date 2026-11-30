import Link from "next/link";
import { Alert, Badge, PageHeader, Panel, buttonClass } from "@/components/admin/ui";
import { STATUS_LABELS, STATUS_TONES, TYPE_LABELS } from "@/components/admin/inbox-labels";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { mailConfigured } from "@/lib/server/mail";
import { listSubmissions, submissionCounts } from "@/lib/server/inbox";
import { SUBMISSION_STATUS, SUBMISSION_TYPES } from "@/lib/server/models/Submission";

export const metadata = { title: "Inbox" };

// Reads the session + URL per request (see HANDOVER decision 72).
export const instant = false;

const one = (v) => (Array.isArray(v) ? v[0] : v);
const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function InboxPage({ searchParams }) {
    const user = await requirePermission("inbox.read");
    const sp = await searchParams;
    const type = SUBMISSION_TYPES.includes(one(sp.type)) ? one(sp.type) : "";
    const status = SUBMISSION_STATUS.includes(one(sp.status)) ? one(sp.status) : "";
    const q = one(sp.q)?.slice(0, 80) ?? "";
    const page = Number.parseInt(one(sp.page) ?? "1", 10) || 1;

    const [{ items, total, pages, page: current }, counts] = await Promise.all([listSubmissions({ type, status, q, page }), submissionCounts()]);
    const params = (extra) => new URLSearchParams({ ...(type && { type }), ...(status && { status }), ...(q && { q }), ...extra }).toString();

    return (
        <>
            <PageHeader
                title="Inbox"
                description="Membership applications and contact messages from the website."
                actions={
                    can(user.role, "inbox.manage") ? (
                        <a href={`/api/admin/inbox/export?${params({})}`} className={buttonClass("secondary")}>
                            Export CSV
                        </a>
                    ) : null
                }
            />

            {sp.deleted ? (
                <Alert tone="success" className="mb-6">
                    Submission deleted.
                </Alert>
            ) : null}
            {!mailConfigured() ? (
                <Alert tone="warning" className="mb-6">
                    Email notifications are off — set SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_INBOX_TO in the server environment. Submissions still arrive here.
                </Alert>
            ) : null}

            <nav aria-label="Status" className="mb-4 flex flex-wrap gap-2 text-[13px]">
                {["", ...SUBMISSION_STATUS].map((s) => (
                    <Link
                        key={s || "all"}
                        href={`/admin/inbox?${new URLSearchParams({ ...(type && { type }), ...(s && { status: s }), ...(q && { q }) })}`}
                        aria-current={status === s ? "page" : undefined}
                        className="rounded-md border border-line px-2.5 py-1 text-ink-2 hover:bg-sunken aria-[current=page]:border-primary aria-[current=page]:text-ink"
                    >
                        {s ? STATUS_LABELS[s] : "All (no spam)"}
                        {s && counts[s] ? <span className="ml-1.5 tabular-nums text-ink-3">{counts[s]}</span> : null}
                    </Link>
                ))}
            </nav>

            <form role="search" action="/admin/inbox" className="mb-5 flex flex-wrap items-end gap-3">
                {status ? <input type="hidden" name="status" value={status} /> : null}
                <div className="min-w-56 flex-1">
                    <label htmlFor="inbox-q" className="mb-1.5 block text-sm font-medium text-ink">
                        Search
                    </label>
                    <input id="inbox-q" name="q" type="search" defaultValue={q} placeholder="Name, email, company, message…" className="block h-10 w-full rounded-md border border-line bg-panel px-3 text-[15px] placeholder:text-ink-3 focus:border-primary focus:outline-none" />
                </div>
                <div>
                    <label htmlFor="inbox-type" className="mb-1.5 block text-sm font-medium text-ink">
                        Form
                    </label>
                    <select id="inbox-type" name="type" defaultValue={type} className="block h-10 rounded-md border border-line bg-panel px-3 text-[15px] focus:border-primary focus:outline-none">
                        <option value="">Both forms</option>
                        {SUBMISSION_TYPES.map((t) => (
                            <option key={t} value={t}>
                                {TYPE_LABELS[t]}
                            </option>
                        ))}
                    </select>
                </div>
                <button type="submit" className={buttonClass("secondary")}>
                    Apply
                </button>
            </form>

            <Panel>
                {items.length ? (
                    <ul className="divide-y divide-line">
                        {items.map((s) => (
                            <li key={s.id}>
                                <Link href={`/admin/inbox/${s.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-sunken/60">
                                    <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${s.status === "new" ? "bg-primary" : "bg-transparent"}`} />
                                    <span className="min-w-0 flex-1">
                                        <span className={`block truncate text-[15px] ${s.status === "new" ? "font-semibold text-ink" : "text-ink"}`}>
                                            {s.name}
                                            {s.data.company ? <span className="font-normal text-ink-3"> · {s.data.company}</span> : null}
                                        </span>
                                        <span className="block truncate text-[13px] text-ink-3">{s.data.message || s.email}</span>
                                    </span>
                                    <Badge>{TYPE_LABELS[s.type]}</Badge>
                                    <Badge tone={STATUS_TONES[s.status]}>{STATUS_LABELS[s.status]}</Badge>
                                    <time dateTime={s.createdAt} className="w-28 shrink-0 text-right text-[13px] tabular-nums text-ink-3">
                                        {dateTime.format(new Date(s.createdAt))}
                                    </time>
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="px-5 py-10 text-center text-ink-3">{q || type || status ? "Nothing matches these filters." : "No submissions yet."}</p>
                )}
            </Panel>

            {pages > 1 ? (
                <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-[13px] text-ink-3">
                    {current > 1 ? (
                        <Link href={`/admin/inbox?${params({ page: String(current - 1) })}`} className={buttonClass("secondary")}>
                            ← Newer
                        </Link>
                    ) : (
                        <span />
                    )}
                    <span>
                        {total} total · page {current} of {pages}
                    </span>
                    {current < pages ? (
                        <Link href={`/admin/inbox?${params({ page: String(current + 1) })}`} className={buttonClass("secondary")}>
                            Older →
                        </Link>
                    ) : (
                        <span />
                    )}
                </nav>
            ) : null}
        </>
    );
}
