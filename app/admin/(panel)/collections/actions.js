"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getEntrySchema } from "@/lib/content-schemas/entries";
import { audit } from "@/lib/server/audit";
import { authorizeAction } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { ContentConflictError, createEntry, deleteEntry, getEntry, moveEntry, setEntryPublished, updateEntry } from "@/lib/server/content-admin";
import { CONTENT_TAG } from "@/lib/server/content-store";

const KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function expire(kind) {
    updateTag(CONTENT_TAG.entries(kind));
    updateTag(CONTENT_TAG.media); // newly uploaded images must resolve on the next render
}

/**
 * Item editor. Form fields: kind, key ("" = new), rev (item version), intent ("save" | "save_publish"), payload.
 * @returns {Promise<{ ok?: boolean, message?: string, error?: string, fieldErrors?: object, rev?: number, conflict?: boolean, at?: number }>}
 */
export async function entryEditorAction(_prev, formData) {
    const kind = String(formData.get("kind") ?? "");
    const key = String(formData.get("key") ?? "");
    const intent = String(formData.get("intent") ?? "save");
    const rev = Number.parseInt(String(formData.get("rev") ?? "0"), 10);
    const schema = getEntrySchema(kind);
    if (!schema || (key && !KEY.test(key))) return { error: "Unknown item." };

    const user = await authorizeAction("content.edit");
    if (!user || user.mustChangePassword) return { error: "Your session has ended. Sign in again." };
    const canPublish = can(user.role, "content.publish");
    if (intent === "save_publish" && !canPublish) return { error: "Your role can save but not publish. Ask an admin to publish." };

    let payload;
    try {
        payload = JSON.parse(String(formData.get("payload") ?? "null"));
    } catch {
        return { error: "The form data was damaged. Reload and try again." };
    }

    try {
        if (!key) {
            const res = await createEntry(kind, payload, user);
            if (!res.ok) return { error: res.error ?? "Fix the highlighted fields.", fieldErrors: res.fieldErrors };
            if (intent === "save_publish") await setEntryPublished(kind, res.key, true);
            await audit({ action: "entry.create", actor: user, target: { type: kind, id: res.key, label: payload?.en?.[schema.titleField] }, meta: { published: intent === "save_publish" } });
            expire(kind);
            redirect(`/admin/collections/${kind}/${res.key}?created=1`);
        }

        const res = await updateEntry(kind, key, payload, rev, user, { canEditPublished: canPublish });
        if (!res.ok) return { error: res.error ?? "Fix the highlighted fields — nothing was saved.", fieldErrors: res.fieldErrors };
        let version = res.version;
        if (intent === "save_publish") {
            await setEntryPublished(kind, key, true);
            version += 1;
        }
        await audit({ action: "entry.update", actor: user, target: { type: kind, id: key, label: res.after.en?.[schema.titleField] }, meta: { published: intent === "save_publish" || undefined }, changes: { before: res.before, after: res.after } });
        expire(kind);
        refresh();
        return { ok: true, message: intent === "save_publish" ? "Saved and published." : "Saved.", rev: version, at: Date.now() };
    } catch (error) {
        if (error instanceof ContentConflictError) return { error: error.message, conflict: true };
        if (error?.digest?.startsWith?.("NEXT_REDIRECT")) throw error;
        console.error("[entries] save failed", kind, key, error);
        return { error: "Something went wrong on the server. Your edits are still on screen — try again." };
    }
}

/** List row buttons: publish / unpublish / up / down / delete (admins only). Plain form action. */
export async function entryRowAction(formData) {
    const kind = String(formData.get("kind") ?? "");
    const key = String(formData.get("key") ?? "");
    const intent = String(formData.get("intent") ?? "");
    const schema = getEntrySchema(kind);
    if (!schema || !KEY.test(key)) return;

    const user = await authorizeAction("content.publish");
    if (!user || user.mustChangePassword) redirect("/admin/forbidden");

    const item = await getEntry(kind, key);
    if (!item) return;
    const target = { type: kind, id: key, label: item.en?.[schema.titleField] };

    if (intent === "publish" || intent === "unpublish") {
        await setEntryPublished(kind, key, intent === "publish");
        await audit({ action: `entry.${intent}`, actor: user, target });
    } else if ((intent === "up" || intent === "down") && schema.ordered) {
        await moveEntry(kind, key, intent === "up" ? -1 : 1);
        await audit({ action: "entry.reorder", actor: user, target, meta: { direction: intent } });
    } else if (intent === "delete") {
        const deleted = await deleteEntry(kind, key);
        if (deleted) await audit({ action: "entry.delete", actor: user, target, changes: { before: { en: deleted.en, ko: deleted.ko }, after: null } });
        expire(kind);
        redirect(`/admin/collections/${kind}?deleted=${encodeURIComponent(key)}`);
    } else return;

    expire(kind);
    refresh();
}
