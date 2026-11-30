import Link from "next/link";
import { notFound } from "next/navigation";
import RestoreForm from "@/components/admin/content/RestoreForm";
import { Badge, PageHeader, Panel } from "@/components/admin/ui";
import { getContentSchema } from "@/lib/content-schemas";
import { requirePermission } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { getEditorState, getVersion, listVersions } from "@/lib/server/content-admin";

export const metadata = { title: "Page history" };

// Reads the session + URL per request: admin navigations block on the server by design
// (silences the dev-only instant-navigation warning about params/searchParams).
export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Flatten to "en › primary › 2 › label" → value, for a readable "what differs from live" list. */
function flatten(value, path = [], out = new Map()) {
    if (Array.isArray(value)) value.forEach((v, i) => flatten(v, [...path, String(i + 1)], out));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) flatten(v, [...path, k], out);
    else if (value !== null && value !== undefined && value !== "") out.set(path.join(" › "), value);
    return out;
}

function differences(a, b) {
    const fa = flatten(a);
    const fb = flatten(b);
    const keys = new Set([...fa.keys(), ...fb.keys()]);
    return [...keys].filter((k) => fa.get(k) !== fb.get(k));
}

export default async function HistoryPage({ params }) {
    const user = await requirePermission("content.read");
    const { key } = await params;
    const schema = getContentSchema(key);
    if (!schema) notFound();

    const [state, versions] = await Promise.all([getEditorState(key), listVersions(key)]);
    if (!state) notFound();

    // Differences vs the live version (bounded: history is capped at 50 versions per document).
    const live = { en: state.published.en, ko: state.published.ko };
    const bodies = await Promise.all(versions.map((v) => (v.version === state.version ? null : getVersion(key, v.version))));
    const canRestore = can(user.role, "content.edit");

    return (
        <>
            <p className="mb-4 text-[13px]">
                <Link href={`/admin/pages/${key}`} className="text-ink-3 hover:text-ink">
                    ← {schema.label}
                </Link>
            </p>
            <PageHeader title={`${schema.label} — history`} description="Every published version. Restoring copies a version into the draft; it goes live only when you publish it." />

            <Panel>
                {versions.length ? (
                    <ol className="divide-y divide-line">
                        {versions.map((v, i) => {
                            const isLive = v.version === state.version;
                            const diff = bodies[i] ? differences({ en: bodies[i].en, ko: bodies[i].ko }, live) : [];
                            return (
                                <li key={v.version} className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                                    <div className="min-w-0">
                                        <p className="flex flex-wrap items-center gap-2 text-[15px] text-ink">
                                            <span className="font-medium tabular-nums">Version {v.version}</span>
                                            {isLive ? <Badge tone="success">Live</Badge> : null}
                                            {v.note ? <Badge>{v.note}</Badge> : null}
                                        </p>
                                        <p className="mt-0.5 text-[13px] text-ink-3">
                                            {v.publishedAt ? dateTime.format(new Date(v.publishedAt)) : "—"}
                                            {v.publishedBy ? ` · ${v.publishedBy}` : ""}
                                        </p>
                                        {!isLive ? (
                                            diff.length ? (
                                                <details className="mt-2 text-[13px]">
                                                    <summary className="cursor-pointer text-ink-2">
                                                        {diff.length} field{diff.length === 1 ? "" : "s"} differ from the live version
                                                    </summary>
                                                    <ul className="mt-1.5 space-y-0.5 text-ink-3">
                                                        {diff.slice(0, 12).map((p) => (
                                                            <li key={p}>{p}</li>
                                                        ))}
                                                        {diff.length > 12 ? <li>…and {diff.length - 12} more</li> : null}
                                                    </ul>
                                                </details>
                                            ) : (
                                                <p className="mt-2 text-[13px] text-ink-3">Same content as the live version.</p>
                                            )
                                        ) : null}
                                    </div>
                                    {!isLive && canRestore ? <RestoreForm docKey={key} version={v.version} /> : null}
                                </li>
                            );
                        })}
                    </ol>
                ) : (
                    <p className="px-5 py-8 text-ink-3">Nothing published from the console yet. The first publish also saves the original version here.</p>
                )}
            </Panel>
        </>
    );
}
