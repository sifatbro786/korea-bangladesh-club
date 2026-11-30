"use client";

import { useActionState, useState } from "react";
import { saveSettingsAction, testEmailAction } from "@/app/admin/(panel)/settings/actions";
import { Alert, Button, Panel } from "./ui";

const INPUT = "block h-10 w-full rounded-md border bg-panel px-3 text-[15px] text-ink placeholder:text-ink-3 focus:border-primary focus:outline-none";

function Toggle({ id, checked, onChange, label, hint }) {
    return (
        <label htmlFor={id} className="flex items-start gap-3">
            <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 accent-primary" />
            <span>
                <span className="block text-[15px] font-medium text-ink">{label}</span>
                {hint ? <span className="block text-[13px] text-ink-3">{hint}</span> : null}
            </span>
        </label>
    );
}

export default function SettingsForm({ initial, mail }) {
    const [state, action, pending] = useActionState(saveSettingsAction, {});
    const [mailState, mailAction, mailPending] = useActionState(testEmailAction, {});
    const [v, setV] = useState({
        maintenanceEnabled: initial.maintenance.enabled,
        maintenanceMessage: initial.maintenance.message,
        maintenanceMessageKo: initial.maintenance.messageKo,
        noindex: initial.noindex,
        redirects: initial.redirects,
    });
    const fe = state.fieldErrors ?? {};
    const set = (k) => (val) => setV((s) => ({ ...s, [k]: val }));
    const setRedirect = (i, patch) => setV((s) => ({ ...s, redirects: s.redirects.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));

    return (
        <div className="space-y-6">
            <form action={action} className="space-y-6">
                <input type="hidden" name="payload" value={JSON.stringify(v)} />

                <Panel title="Maintenance mode" description="Visitors see a short notice (503). Signed-in admins still see the site.">
                    <div className="space-y-4 px-5 py-5">
                        <Toggle id="mt" checked={v.maintenanceEnabled} onChange={set("maintenanceEnabled")} label="Show the maintenance notice to visitors" />
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink">Message — English</span>
                                <textarea rows={3} maxLength={500} value={v.maintenanceMessage} onChange={(e) => set("maintenanceMessage")(e.target.value)} placeholder="We're making a few changes… (default text if empty)" className={`${INPUT} h-auto py-2 border-line`} />
                            </label>
                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink">Message — Korean</span>
                                <textarea lang="ko" rows={3} maxLength={500} value={v.maintenanceMessageKo} onChange={(e) => set("maintenanceMessageKo")(e.target.value)} className={`${INPUT} h-auto py-2 border-line`} />
                            </label>
                        </div>
                    </div>
                </Panel>

                <Panel title="Search engines">
                    <div className="px-5 py-5">
                        <Toggle id="ni" checked={v.noindex} onChange={set("noindex")} label="Ask search engines not to index the site" hint="For a staging copy or before launch. Leave off on the live site." />
                    </div>
                </Panel>

                <Panel title="Redirects" description="Send old addresses (e.g. from the previous website) to their new pages.">
                    <div className="space-y-3 px-5 py-5">
                        {v.redirects.map((r, i) => (
                            <div key={i} className="grid items-start gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
                                <div>
                                    <input aria-label={`Redirect ${i + 1}: old path`} value={r.from} onChange={(e) => setRedirect(i, { from: e.target.value })} placeholder="/old-page" className={`${INPUT} ${fe[`redirects.${i}.from`] ? "border-danger" : "border-line"}`} />
                                    {fe[`redirects.${i}.from`] ? <p className="mt-1 text-[13px] text-danger">{fe[`redirects.${i}.from`]}</p> : null}
                                </div>
                                <div>
                                    <input aria-label={`Redirect ${i + 1}: goes to`} value={r.to} onChange={(e) => setRedirect(i, { to: e.target.value })} placeholder="/about" className={`${INPUT} ${fe[`redirects.${i}.to`] ? "border-danger" : "border-line"}`} />
                                    {fe[`redirects.${i}.to`] ? <p className="mt-1 text-[13px] text-danger">{fe[`redirects.${i}.to`]}</p> : null}
                                </div>
                                <label className="flex h-10 items-center gap-2 text-[13px] text-ink-2">
                                    <input type="checkbox" checked={r.permanent} onChange={(e) => setRedirect(i, { permanent: e.target.checked })} className="size-4 accent-primary" />
                                    Permanent
                                </label>
                                <button type="button" onClick={() => setV((s) => ({ ...s, redirects: s.redirects.filter((_, j) => j !== i) }))} className="h-10 rounded-md px-2.5 text-[13px] text-ink-2 hover:bg-sunken hover:text-danger">
                                    Remove
                                </button>
                            </div>
                        ))}
                        <button type="button" onClick={() => setV((s) => ({ ...s, redirects: [...s.redirects, { from: "", to: "", permanent: true }] }))} className="h-8 rounded-md px-2.5 text-[13px] text-ink-2 hover:bg-sunken">
                            + Add redirect
                        </button>
                        <p className="text-[13px] text-ink-3">Paths only (no domain). Addresses with a file extension (.html, .php) don&rsquo;t reach the app — add those in nginx on the VPS.</p>
                    </div>
                </Panel>

                {state.error ? <Alert>{state.error}</Alert> : null}
                {state.ok ? <Alert tone="success">{state.message}</Alert> : null}
                <Button type="submit" disabled={pending}>
                    {pending ? "Saving…" : "Save settings"}
                </Button>
            </form>

            <Panel title="Email" description={mail.configured ? `Notifications go to ${mail.to}.` : "Not configured — form submissions only appear in the inbox."}>
                <form action={mailAction} className="space-y-3 px-5 py-5">
                    <p className="text-[14px] text-ink-2">Sends a test message to your own address with the server&rsquo;s SMTP settings.</p>
                    {mailState.error ? <Alert>{mailState.error}</Alert> : null}
                    {mailState.ok ? <Alert tone="success">{mailState.message}</Alert> : null}
                    <Button type="submit" variant="secondary" disabled={mailPending}>
                        {mailPending ? "Sending…" : "Send test email"}
                    </Button>
                </form>
            </Panel>
        </div>
    );
}
