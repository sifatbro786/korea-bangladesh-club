"use client";

import { useActionState } from "react";
import { inboxAction } from "@/app/admin/(panel)/inbox/actions";
import { STATUS_LABELS } from "./inbox-labels";
import { Alert, Button } from "./ui";

/** Status select + note form for one submission (admins). */
export function StatusForm({ id, status }) {
    const [state, action, pending] = useActionState(inboxAction, {});
    return (
        <form action={action} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="intent" value="status" />
            <div>
                <label htmlFor="sub-status" className="mb-1.5 block text-sm font-medium text-ink">
                    Status
                </label>
                <select id="sub-status" name="status" defaultValue={status} className="block h-10 rounded-md border border-line bg-panel px-3 text-[15px] focus:border-primary focus:outline-none">
                    {Object.entries(STATUS_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>
                            {l}
                        </option>
                    ))}
                </select>
            </div>
            <Button type="submit" variant="secondary" disabled={pending}>
                {pending ? "Saving…" : "Update"}
            </Button>
            {state.error ? <Alert className="w-full">{state.error}</Alert> : null}
        </form>
    );
}

export function NoteForm({ id }) {
    const [state, action, pending] = useActionState(inboxAction, {});
    return (
        <form action={action} key={state.at} className="space-y-3">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="intent" value="note" />
            <label htmlFor="sub-note" className="block text-sm font-medium text-ink">
                Add a note
            </label>
            <textarea id="sub-note" name="note" rows={3} maxLength={2000} placeholder="Called back on…, nominated by…" className="block w-full rounded-md border border-line bg-panel px-3 py-2 text-[15px] placeholder:text-ink-3 focus:border-primary focus:outline-none" />
            {state.error ? <Alert>{state.error}</Alert> : null}
            <Button type="submit" variant="secondary" disabled={pending}>
                {pending ? "Saving…" : "Add note"}
            </Button>
        </form>
    );
}
