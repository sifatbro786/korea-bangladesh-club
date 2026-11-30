"use client";

import Link from "next/link";
import { useActionState } from "react";
import { restoreVersionAction } from "@/app/admin/(panel)/pages/actions";
import { Button } from "../ui";

export default function RestoreForm({ docKey, version }) {
    const [state, formAction, pending] = useActionState(restoreVersionAction, {});
    return (
        <form action={formAction} className="flex flex-wrap items-center justify-end gap-3">
            <input type="hidden" name="key" value={docKey} />
            <input type="hidden" name="version" value={version} />
            {state.error ? <span className="text-[13px] text-danger">{state.error}</span> : null}
            {state.ok ? (
                <span className="text-[13px] text-success">
                    Copied to the draft.{" "}
                    <Link href={`/admin/pages/${docKey}`} className="font-medium underline">
                        Review &amp; publish
                    </Link>
                </span>
            ) : (
                <Button
                    type="submit"
                    variant="secondary"
                    className="h-9"
                    disabled={pending}
                    onClick={(e) => {
                        if (!confirm(`Replace the current draft with version ${version}? The live site doesn't change until you publish.`)) e.preventDefault();
                    }}
                >
                    {pending ? "Restoring…" : "Restore to draft"}
                </Button>
            )}
        </form>
    );
}
