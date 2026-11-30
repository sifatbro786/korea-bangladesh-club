"use client";

import { buttonClass, PageHeader } from "@/components/admin/ui";

/** Panel-wide error boundary (e.g. database unreachable). Details stay in the server log. */
export default function PanelError({ error, reset }) {
    return (
        <>
            <PageHeader
                title="Something went wrong"
                description="The console couldn't load this page. If it keeps happening, the database may be unreachable — check the server log."
            />
            {error?.digest ? <p className="mb-6 text-[13px] text-ink-3">Reference: {error.digest}</p> : null}
            <button type="button" onClick={reset} className={buttonClass("secondary")}>
                Try again
            </button>
        </>
    );
}
