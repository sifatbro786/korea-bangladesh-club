import Link from "next/link";
import { notFound } from "next/navigation";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { NoteForm, StatusForm } from "@/components/admin/InboxControls";
import { FIELD_LABELS, STATUS_LABELS, STATUS_TONES, TYPE_LABELS } from "@/components/admin/inbox-labels";
import { Badge, PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { getSubmission } from "@/lib/server/inbox";
import { inboxDeleteAction } from "../actions";

export const metadata = { title: "Submission" };

// Reads the session + URL per request (see HANDOVER decision 72).
export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const when = (iso) => (iso ? dateTime.format(new Date(iso)) : "—");

export default async function SubmissionPage({ params }) {
    const user = await requirePermission("inbox.read");
    const { id } = await params;
    const s = await getSubmission(id);
    if (!s) notFound();
    const manage = can(user.role, "inbox.manage");
    const fields = Object.entries(FIELD_LABELS).filter(([k]) => s.data[k]);

    return (
        <>
            <p className="mb-4 text-[13px]">
                <Link href="/admin/inbox" className="text-ink-3 hover:text-ink">
                    ← Inbox
                </Link>
            </p>
            <PageHeader title={s.name} description={`${TYPE_LABELS[s.type]} · received ${when(s.createdAt)} · ${s.locale === "ko" ? "Korean" : "English"} site`} />

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="space-y-6">
                    <Panel title="Details">
                        <dl className="divide-y divide-line">
                            {fields.map(([k, label]) => (
                                <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[160px_minmax(0,1fr)]">
                                    <dt className="text-[13px] text-ink-3">{label}</dt>
                                    <dd className="text-[15px] whitespace-pre-wrap break-words text-ink">
                                        {k === "email" ? (
                                            <a href={`mailto:${s.data.email}`} className="text-primary hover:underline">
                                                {s.data.email}
                                            </a>
                                        ) : k === "phone" ? (
                                            <a href={`tel:${s.data.phone.replace(/[^+0-9]/g, "")}`} className="text-primary hover:underline">
                                                {s.data.phone}
                                            </a>
                                        ) : (
                                            s.data[k]
                                        )}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </Panel>

                    <Panel title="Notes" description="Visible to the club's admin team only.">
                        {s.notes.length ? (
                            <ul className="divide-y divide-line">
                                {s.notes.map((n) => (
                                    <li key={n.id} className="px-5 py-3">
                                        <p className="text-[15px] whitespace-pre-wrap text-ink">{n.text}</p>
                                        <p className="mt-1 text-[12px] text-ink-3">
                                            {n.by ?? "—"} · {when(n.at)}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="px-5 py-4 text-[14px] text-ink-3">No notes yet.</p>
                        )}
                        {manage ? (
                            <div className="border-t border-line px-5 py-4">
                                <NoteForm id={s.id} />
                            </div>
                        ) : null}
                    </Panel>
                </div>

                <div className="space-y-6">
                    <Panel title="Status">
                        <div className="space-y-4 px-5 py-4 text-[14px]">
                            <p>
                                <Badge tone={STATUS_TONES[s.status]}>{STATUS_LABELS[s.status]}</Badge>
                                {s.handledBy ? <span className="ml-2 text-ink-3">by {s.handledBy}</span> : null}
                            </p>
                            {manage ? <StatusForm id={s.id} status={s.status} /> : null}
                            <p className="text-[13px] text-ink-3">
                                {s.expireAt
                                    ? `Deleted automatically on ${when(s.expireAt)} (privacy notice retention).`
                                    : "Kept until someone deletes it."}
                            </p>
                        </div>
                    </Panel>
                    <Panel title="Email notification">
                        <p className="px-5 py-4 text-[14px] text-ink-2">
                            {s.mail.sentAt ? `Sent to the secretariat ${when(s.mail.sentAt)}.` : s.mail.error ? `Failed: ${s.mail.error}` : "Not sent (email is not configured, or still sending)."}
                        </p>
                    </Panel>
                    {manage ? (
                        <Panel title="Delete">
                            <form action={inboxDeleteAction} className="px-5 py-4">
                                <input type="hidden" name="id" value={s.id} />
                                <ConfirmButton variant="danger" message="Delete this submission permanently?">
                                    Delete submission
                                </ConfirmButton>
                            </form>
                        </Panel>
                    ) : null}
                </div>
            </div>
        </>
    );
}
