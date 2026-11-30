import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { resolveMediaFile } from "@/lib/server/media/storage";

/**
 * GET /media/<name>.webp — serves uploaded images from MEDIA_DIR (outside /public).
 * File names are content-unique (a replaced image gets a new name), so responses are
 * immutable for a year. Only names matching MEDIA_FILE_PATTERN resolve (no traversal).
 * On the VPS nginx can serve MEDIA_DIR directly instead (see HANDOVER → Hosting); this route
 * keeps local dev and a plain `next start` working.
 */

const SECURITY = {
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-site",
};

const notFound = () => new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...SECURITY } });

async function serve(request, params, withBody) {
    const { name } = await params;
    const file = resolveMediaFile(name);
    if (!file) return notFound();

    let info;
    try {
        info = await stat(file);
        if (!info.isFile()) return notFound();
    } catch {
        return notFound();
    }

    const etag = `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
    const headers = {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "Last-Modified": info.mtime.toUTCString(),
        ETag: etag,
        ...SECURITY,
    };
    if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });

    headers["Content-Length"] = String(info.size);
    if (!withBody) return new Response(null, { status: 200, headers });
    return new Response(Readable.toWeb(createReadStream(file)), { status: 200, headers });
}

export function GET(request, { params }) {
    return serve(request, params, true);
}

export function HEAD(request, { params }) {
    return serve(request, params, false);
}
