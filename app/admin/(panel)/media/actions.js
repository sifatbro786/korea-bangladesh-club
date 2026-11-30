"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/server/audit";
import { authorizeAction } from "@/lib/server/auth/dal";
import { CONTENT_TAG } from "@/lib/server/content-store";
import { deleteMedia, getMediaByKey, updateMedia } from "@/lib/server/media/library";
import { buildMediaUsageIndex } from "@/lib/server/media/usage";
import { MEDIA_GRADES, MEDIA_KEY_PATTERN } from "@/lib/server/models/Media";

// "center", "center 35%", "42.5% 18%", "left top" …
const POSITION = /^(center|left|right|top|bottom|\d{1,3}(\.\d{1,2})?%)( (center|top|bottom|left|right|\d{1,3}(\.\d{1,2})?%))?$/;

const httpsUrl = z
    .string()
    .trim()
    .max(500)
    .refine((v) => {
        try {
            const u = new URL(v);
            return u.protocol === "https:" || u.protocol === "http:";
        } catch {
            return false;
        }
    }, "Enter a full link starting with https://");

const updateSchema = z
    .object({
        key: z.string().regex(MEDIA_KEY_PATTERN),
        altEn: z.string().trim().max(500, "Keep it under 500 characters."),
        altKo: z.string().trim().max(500, "Keep it under 500 characters."),
        grade: z.enum(MEDIA_GRADES),
        objectPosition: z.string().trim().regex(POSITION, "Pick a focal point on the image."),
        creditName: z.string().trim().max(120, "Keep it under 120 characters."),
        creditUrl: z.union([z.literal(""), httpsUrl]),
    })
    .refine((v) => !v.creditUrl || v.creditName, { path: ["creditName"], message: "Add the photographer's name for this link." });

const fields = (formData, keys) => Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));

/**
 * Save alt text (EN/KO), grade, focal point and credit.
 * @returns {Promise<{ ok?: true, message?: string, error?: string, fieldErrors?: Record<string, string> }>}
 */
export async function updateMediaAction(_prev, formData) {
    const user = await authorizeAction("media.upload");
    if (!user || user.mustChangePassword) return { error: "You can't edit images with this account." };

    const parsed = updateSchema.safeParse(fields(formData, ["key", "altEn", "altKo", "grade", "objectPosition", "creditName", "creditUrl"]));
    if (!parsed.success) {
        const fieldErrors = {};
        for (const issue of parsed.error.issues) fieldErrors[issue.path[0]] ??= issue.message;
        return { fieldErrors };
    }
    const v = parsed.data;

    const result = await updateMedia(
        v.key,
        {
            alt: { en: v.altEn, ko: v.altKo },
            grade: v.grade,
            objectPosition: v.objectPosition,
            credit: v.creditName ? { name: v.creditName, url: v.creditUrl || null } : null,
        },
        user.id,
    );
    if (!result) return { error: "This image no longer exists." };

    await audit({ action: "media.update", actor: user, target: { type: "media", id: v.key, label: v.key }, changes: result });
    updateTag(CONTENT_TAG.media); // every page showing this image re-renders with the new alt/crop
    return { ok: true, message: v.altEn ? "Saved. The website now uses these details." : "Saved — but add English alt text before using this image on the site." };
}

/**
 * Delete an image. Refused while any page, event, post or company still uses it.
 * @returns {Promise<{ error?: string }>}
 */
export async function deleteMediaAction(_prev, formData) {
    const user = await authorizeAction("media.delete");
    if (!user || user.mustChangePassword) return { error: "Your role can't delete images." };

    const key = String(formData.get("key") ?? "");
    if (!MEDIA_KEY_PATTERN.test(key)) return { error: "Unknown image." };
    if (formData.get("confirm") !== "yes") return { error: "Tick the box to confirm." };

    const media = await getMediaByKey(key);
    if (!media) return { error: "This image no longer exists." };

    const usage = (await buildMediaUsageIndex()).get(key) ?? [];
    if (usage.length) {
        await audit({ action: "media.delete", status: "failure", actor: user, target: { type: "media", id: key, label: key }, meta: { reason: "in_use", usage: usage.length } });
        return { error: `Still used in ${usage.length} place${usage.length === 1 ? "" : "s"} — replace it there first.` };
    }

    const deleted = await deleteMedia(key);
    if (deleted) {
        await audit({
            action: "media.delete",
            actor: user,
            target: { type: "media", id: key, label: deleted.file?.originalName ?? key },
            changes: { before: { src: deleted.src, alt: deleted.alt, source: deleted.source }, after: null },
        });
        updateTag(CONTENT_TAG.media);
    }
    redirect(`/admin/media?deleted=${encodeURIComponent(key)}`);
}
