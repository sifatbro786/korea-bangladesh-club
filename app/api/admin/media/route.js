import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { getCurrentUser } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { CONTENT_TAG } from "@/lib/server/content-store";
import { getEnv } from "@/lib/server/env";
import { createUpload } from "@/lib/server/media/library";
import { MediaInputError } from "@/lib/server/media/process";
import { consumeRateLimit } from "@/lib/server/rate-limit";
import { isSameOrigin, metaFromHeaders } from "@/lib/server/request-meta";

/**
 * POST /api/admin/media — upload ONE image (multipart: `file`, optional `altEn`, `altKo`).
 * A route handler, not a Server Action: Server Actions cap bodies at 1 MB and can't report
 * upload progress. `request.formData()` gives a standard File — no multer needed.
 *
 * 201 { media, duplicate:false } · 200 { media, duplicate:true } · 400/401/403/413/415/429 { error }
 */

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const fail = (status, error, extra = {}) => NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...extra } });

const UPLOADS_PER_HOUR = 120;

export async function POST(request) {
    if (!isSameOrigin(request.headers)) return fail(403, "Cross-site request refused.");

    const user = await getCurrentUser();
    if (!user) return fail(401, "Your session has ended. Sign in again.");
    if (user.mustChangePassword || !can(user.role, "media.upload")) return fail(403, "Your role can't upload images.");

    const env = getEnv();
    const maxBytes = env.MEDIA_MAX_UPLOAD_MB * 1024 * 1024;
    // Refuse oversized bodies before parsing them (multipart overhead allowance: 64 KB).
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > maxBytes + 65_536) return fail(413, `The file is larger than ${env.MEDIA_MAX_UPLOAD_MB} MB.`);
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return fail(415, "Send the image as multipart/form-data.");

    const limit = await consumeRateLimit(`media-upload:${user.id}`, { limit: UPLOADS_PER_HOUR, windowMs: 3_600_000 });
    if (!limit.ok) return fail(429, "Too many uploads. Try again later.", { "Retry-After": String(limit.retryAfterSec) });

    let form;
    try {
        form = await request.formData();
    } catch {
        return fail(400, "The upload could not be read.");
    }
    const files = form.getAll("file").filter((f) => typeof f === "object" && f !== null && "arrayBuffer" in f);
    if (files.length !== 1) return fail(400, "Upload one image per request.");
    const [file] = files;

    const meta = metaFromHeaders(request.headers);
    try {
        const result = await createUpload({
            file,
            alt: { en: String(form.get("altEn") ?? ""), ko: String(form.get("altKo") ?? "") },
            userId: user.id,
            maxBytes,
        });
        if (!result.duplicate) {
            revalidateTag(CONTENT_TAG.media, "max"); // the site's media map learns the new id
            await audit({
                action: "media.upload",
                actor: user,
                target: { type: "media", id: result.media.key, label: result.media.file?.originalName ?? result.media.key },
                meta: { bytes: result.media.file?.bytes, width: result.media.width, height: result.media.height, from: result.media.file?.originalFormat },
                ...meta,
            });
        }
        return NextResponse.json(result, { status: result.duplicate ? 200 : 201, headers: NO_STORE });
    } catch (error) {
        if (error instanceof MediaInputError) {
            await audit({ action: "media.upload", status: "failure", actor: user, target: { type: "media", label: String(file.name).slice(0, 120) }, meta: { reason: error.message }, ...meta });
            return fail(415, error.message);
        }
        console.error("[media] upload failed", error);
        return fail(500, "The upload failed on the server. Try again.");
    }
}
