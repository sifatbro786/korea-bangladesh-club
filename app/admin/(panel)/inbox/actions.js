"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/server/audit";
import { authorizeAction } from "@/lib/server/auth/dal";
import { addSubmissionNote, deleteSubmission, setSubmissionStatus } from "@/lib/server/inbox";
import { SUBMISSION_STATUS } from "@/lib/server/models/Submission";

/** Status change / note on one submission. @returns {Promise<{ ok?: true, error?: string }>} */
export async function inboxAction(_prev, formData) {
    const user = await authorizeAction("inbox.manage");
    if (!user || user.mustChangePassword) return { error: "Your role can read the inbox but not change it." };
    const id = String(formData.get("id") ?? "");
    const intent = String(formData.get("intent") ?? "");

    if (intent === "status") {
        const status = String(formData.get("status") ?? "");
        if (!SUBMISSION_STATUS.includes(status)) return { error: "Unknown status." };
        const res = await setSubmissionStatus(id, status, user);
        if (!res) return { error: "This submission no longer exists." };
        await audit({ action: "inbox.status", actor: user, target: { type: "submission", id }, changes: { before: { status: res.before }, after: { status: res.after } } });
    } else if (intent === "note") {
        const parsed = z.string().trim().min(1, "Write a note first.").max(2000, "Keep notes under 2,000 characters.").safeParse(String(formData.get("note") ?? ""));
        if (!parsed.success) return { error: parsed.error.issues[0].message };
        if (!(await addSubmissionNote(id, parsed.data, user))) return { error: "This submission no longer exists." };
        await audit({ action: "inbox.note", actor: user, target: { type: "submission", id } });
    } else if (intent === "delete") {
        const deleted = await deleteSubmission(id);
        if (deleted) await audit({ action: "inbox.delete", actor: user, target: { type: "submission", id, label: `${deleted.type}: ${deleted.email}` } });
        redirect("/admin/inbox?deleted=1");
    } else return { error: "Unknown action." };

    refresh();
    return { ok: true, at: Date.now() };
}

/** Delete button (plain form action). */
export async function inboxDeleteAction(formData) {
    const fd = new FormData();
    fd.set("id", String(formData.get("id") ?? ""));
    fd.set("intent", "delete");
    const res = await inboxAction(null, fd);
    if (res?.error) redirect("/admin/forbidden");
}
