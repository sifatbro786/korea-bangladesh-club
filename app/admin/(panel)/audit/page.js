import Link from "next/link";
import { fieldPath, formatValue, metaRows } from "@/components/admin/audit-format";
import { auditLabel } from "@/components/admin/audit-labels";
import { Badge, PageHeader, Panel, buttonClass } from "@/components/admin/ui";
import { auditActionGroups, searchAudit } from "@/lib/server/audit";
import { requirePermission } from "@/lib/server/auth/dal";

export const metadata = { title: "Audit log" };

// Reads the session + URL per request (see HANDOVER decision 72).
export const instant = false;

const one = (v) => (Array.isArray(v) ? v[0] : v);
const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const INPUT = "block h-10 rounded-md border border-line bg-panel px-3 text-[14px] focus:border-primary focus:outline-none";

/** path → value for leaves; used to list what a change actually changed. */
function flatten(value, path = [], out = new Map()) {
    if (Array.isArray(value)) value.forEach((v, i) => flatten(v, [...path, String(i + 1)], out));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) flatten(v, [...path, k], out);
    else out.set(fieldPath(path), value);
    return out;
}

function diff(changes) {
    const before = flatten(changes?.before ?? {});
    const after = flatten(changes?.after ?? {});
    const keys = [...new Set([...before.keys(), ...after.keys()])];
    return keys.filter((k) => before.get(k) !== after.get(k)).map((k) => ({ path: k, before: before.get(k), after: after.get(k) }));
}

const show = formatValue;

export default async function AuditPage({ searchParams }) {
    await requirePermission("audit.read");
    const sp = await searchParams;
    const filter = {
        action: one(sp.action)?.replace(/[^a-z_.]/g, "") ?? "",
        status: one(sp.status) ?? "",
        actor: one(sp.actor)?.slice(0, 80) ?? "",
        target: one(sp.target)?.slice(0, 80) ?? "",
        from: one(sp.from) ?? "",
        to: one(sp.to) ?? "",
    };
    const page = Number.parseInt(one(sp.page) ?? "1", 10) || 1;
    const [{ items, total, pages, page: current }, groups] = await Promise.all([searchAudit({ ...filter, page }), auditActionGroups()]);
    const qs = (extra) => new URLSearchParams({ ...Object.fromEntries(Object.entries(filter).filter(([, v]) => v)), ...extra }).toString();

    return (
        <>
            <PageHeader title="Audit log" description="Every sign-in, edit, publish, upload and deletion. Entries can't be changed and are removed automatically after the retention period." />

            <form action="/admin/audit" className="mb-5 flex flex-wrap items-end gap-3 text-[14px]">
                <label className="space-y-1.5">
                    <span className="block text-sm font-medium text-ink">Area</span>
                    <select name="action" defaultValue={filter.action} className={INPUT}>
                        <option value="">Everything</option>
                        {groups.map((g) => (
                            <option key={g} value={`${g}.`}>
                                {g}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="space-y-1.5">
                    <span className="block text-sm font-medium text-ink">Result</span>
                    <select name="status" defaultValue={filter.status} className={INPUT}>
                        <option value="">Any</option>
                        <option value="success">Success</option>
                        <option value="failure">Failure</option>
                    </select>
                </label>
                <label className="space-y-1.5">
                    <span className="block text-sm font-medium text-ink">Person</span>
                    <input name="actor" defaultValue={filter.actor} placeholder="Name or email" className={`${INPUT} w-48`} />
                </label>
                <label className="space-y-1.5">
                    <span className="block text-sm font-medium text-ink">From</span>
                    <input type="date" name="from" defaultValue={filter.from} className={INPUT} />
                </label>
                <label className="space-y-1.5">
                    <span className="block text-sm font-medium text-ink">To</span>
                    <input type="date" name="to" defaultValue={filter.to} className={INPUT} />
                </label>
                {filter.target ? <input type="hidden" name="target" value={filter.target} /> : null}
                <button type="submit" className={buttonClass("secondary")}>
                    Apply
                </button>
                <Link href="/admin/audit" className={buttonClass("ghost")}>
                    Clear
                </Link>
            </form>

            <p className="mb-3 text-[13px] text-ink-3">
                {total} entr{total === 1 ? "y" : "ies"}
                {filter.target ? ` for ${filter.target}` : ""}
                {pages > 1 ? ` · page ${current} of ${pages}` : ""}
            </p>

            <Panel>
                {items.length ? (
                    <ol className="divide-y divide-line">
                        {items.map((e) => {
                            const changed = e.changes ? diff(e.changes) : [];
                            return (
                                <li key={e.id} className="px-5 py-3">
                                    <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
                                        <span aria-hidden="true" className={`mt-2 size-1.5 shrink-0 rounded-full ${e.status === "failure" ? "bg-danger" : "bg-success"}`} />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[14px] text-ink">
                                                {auditLabel(e)}
                                                {e.target?.label || e.target?.id ? (
                                                    <>
                                                        {" · "}
                                                        <Link href={`/admin/audit?${qs({ target: e.target.id ?? "" })}`} className="text-ink-2 hover:underline">
                                                            {e.target.label ?? e.target.id}
                                                        </Link>
                                                    </>
                                                ) : null}
                                                {e.status === "failure" ? <span className="sr-only"> (failed)</span> : null}
                                            </p>
                                            <p className="text-[12px] text-ink-3">
                                                {e.actor ? `${e.actor.name ?? e.actor.email}${e.actor.email && e.actor.name ? ` <${e.actor.email}>` : ""}` : "—"} · {e.ip ?? "—"}
                                            </p>
                                        </div>
                                        {e.status === "failure" ? <Badge tone="danger">Failed</Badge> : null}
                                        <time dateTime={e.createdAt} className="shrink-0 text-[12px] tabular-nums text-ink-3">
                                            {dateTime.format(new Date(e.createdAt))}
                                        </time>
                                    </div>
                                    {changed.length || e.meta ? (
                                        <details className="mt-2 ml-5.5 text-[13px]">
                                            <summary className="cursor-pointer text-ink-2">{changed.length ? `${changed.length} field${changed.length === 1 ? "" : "s"} changed` : "Details"}</summary>
                                            {changed.length ? (
                                                <table className="mt-2 w-full table-fixed border-collapse text-left">
                                                    <thead className="text-ink-3">
                                                        <tr>
                                                            <th className="w-1/3 py-1 pr-3 font-medium">Field</th>
                                                            <th className="py-1 pr-3 font-medium">Before</th>
                                                            <th className="py-1 font-medium">After</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {changed.slice(0, 60).map((c) => (
                                                            <tr key={c.path} className="border-t border-line align-top">
                                                                <td className="py-1 pr-3 break-words text-ink-2">{c.path}</td>
                                                                <td className="py-1 pr-3 break-words text-danger">{show(c.before)}</td>
                                                                <td className="py-1 break-words text-success">{show(c.after)}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            ) : null}
                                            {metaRows(e.meta).length ? (
                                                <dl className="mt-2 grid gap-x-4 gap-y-1 rounded-sm bg-sunken px-3 py-2 text-[13px] sm:grid-cols-[180px_minmax(0,1fr)]">
                                                    {metaRows(e.meta).map((row) => (
                                                        <div key={row.label} className="contents">
                                                            <dt className="text-ink-3">{row.label}</dt>
                                                            <dd className="break-words text-ink">{row.value}</dd>
                                                        </div>
                                                    ))}
                                                </dl>
                                            ) : null}
                                        </details>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ol>
                ) : (
                    <p className="px-5 py-10 text-center text-ink-3">No entries match.</p>
                )}
            </Panel>

            {pages > 1 ? (
                <nav aria-label="Pages" className="mt-6 flex justify-between">
                    {current > 1 ? (
                        <Link href={`/admin/audit?${qs({ page: String(current - 1) })}`} className={buttonClass("secondary")}>
                            ← Newer
                        </Link>
                    ) : (
                        <span />
                    )}
                    {current < pages ? (
                        <Link href={`/admin/audit?${qs({ page: String(current + 1) })}`} className={buttonClass("secondary")}>
                            Older →
                        </Link>
                    ) : null}
                </nav>
            ) : null}
        </>
    );
}
