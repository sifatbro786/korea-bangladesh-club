"use client";

import { useActionState } from "react";
import { deleteMediaAction } from "@/app/admin/(panel)/media/actions";
import { Alert, Button } from "../ui";

/** Two-step delete without a JS dialog: tick the box, then press Delete. Server re-checks usage. */
export default function DeleteMediaForm({ mediaKey, isUpload }) {
    const [state, formAction, pending] = useActionState(deleteMediaAction, {});

    return (
        <form action={formAction} className="space-y-3">
            <input type="hidden" name="key" value={mediaKey} />
            <label className="flex items-start gap-2.5 text-[14px] text-ink-2">
                <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4 accent-danger" />
                <span>
                    I understand this can&rsquo;t be undone{isUpload ? " — the file is removed from the server" : ""}.
                </span>
            </label>
            {state.error ? <Alert>{state.error}</Alert> : null}
            <Button type="submit" variant="danger" disabled={pending}>
                {pending ? "Deleting…" : "Delete image"}
            </Button>
        </form>
    );
}
