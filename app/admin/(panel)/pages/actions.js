"use server";

import { refresh, updateTag } from "next/cache";
import { getContentSchema } from "@/lib/content-schemas";
import { audit } from "@/lib/server/audit";
import { authorizeAction } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { ContentConflictError, discardDraft, publish, restoreToDraft, saveDraft } from "@/lib/server/content-admin";
import { CONTENT_TAG } from "@/lib/server/content-store";

/**
 * Editor actions. Form fields: key, rev, intent ("save" | "publish" | "discard"), payload (JSON { en, ko }).
 * @returns {Promise<{ ok?: boolean, message?: string, error?: string, fieldErrors?: Record<string, string>, rev?: number, conflict?: boolean, at?: number }>}
 */
export async function editorAction(_prev, formData) {
    const key = String(formData.get("key") ?? "");
    const intent = String(formData.get("intent") ?? "save");
    const rev = Number.parseInt(String(formData.get("rev") ?? ""), 10);
    const schema = getContentSchema(key);
    if (!schema || !Number.isInteger(rev)) return { error: "Unknown document." };

    const permission = intent === "publish" ? "content.publish" : "content.edit";
    const user = await authorizeAction(permission);
    if (!user || user.mustChangePassword) {
        return { error: intent === "publish" ? "Your role can save drafts but not publish. Ask an admin to publish." : "Your session has ended. Sign in again." };
    }

    const target = { type: "content", id: key, label: schema.label };
    try {
        if (intent === "discard") {
            const res = await discardDraft(key, rev);
            await audit({ action: "content.discard_draft", actor: user, target });
            refresh();
            return { ok: true, message: "Draft discarded — the editor shows the published version.", rev: res.draftRev, reset: true, at: Date.now() };
        }

        let payload;
        try {
            payload = JSON.parse(String(formData.get("payload") ?? "null"));
        } catch {
            return { error: "The form data was damaged. Reload and try again." };
        }

        if (intent === "publish") {
            const res = await publish(key, payload, rev, user);
            if (!res.ok) return { error: res.error ?? "Fix the highlighted fields before publishing.", fieldErrors: res.fieldErrors };
            updateTag(CONTENT_TAG.document(key));
            updateTag(CONTENT_TAG.media); // newly uploaded images must resolve on the very next render
            await audit({ action: "content.publish", actor: user, target, meta: { version: res.version }, changes: { before: res.before, after: res.after } });
            refresh();
            return { ok: true, message: `Published as version ${res.version}. The website shows it now.`, rev: res.draftRev, at: Date.now() };
        }

        const res = await saveDraft(key, payload, rev, user);
        if (!res.ok) return { error: res.error ?? "Fix the highlighted fields — the draft was not saved.", fieldErrors: res.fieldErrors };
        await audit({ action: "content.save_draft", actor: user, target });
        refresh();
        return {
            ok: true,
            message: can(user.role, "content.publish") ? "Draft saved. The website is unchanged until you publish." : "Draft saved. An admin needs to publish it.",
            rev: res.draftRev,
            at: Date.now(),
        };
    } catch (error) {
        if (error instanceof ContentConflictError) return { error: error.message, conflict: true };
        console.error("[content] editor action failed", key, intent, error);
        return { error: "Something went wrong on the server. Your edits are still on screen — try again." };
    }
}

/** History page: copy a version into the draft. */
export async function restoreVersionAction(_prev, formData) {
    const key = String(formData.get("key") ?? "");
    const version = Number.parseInt(String(formData.get("version") ?? ""), 10);
    const schema = getContentSchema(key);
    if (!schema || !Number.isInteger(version)) return { error: "Unknown version." };

    const user = await authorizeAction("content.edit");
    if (!user || user.mustChangePassword) return { error: "Your role can't restore versions." };

    const res = await restoreToDraft(key, version, user);
    if (!res.ok) return { error: res.error };
    await audit({ action: "content.restore", actor: user, target: { type: "content", id: key, label: schema.label }, meta: { version } });
    refresh();
    return { ok: true, message: `Version ${version} copied into the draft. Open the editor to review and publish it.` };
}
