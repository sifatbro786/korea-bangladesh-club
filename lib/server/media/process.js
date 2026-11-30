import "server-only";
import { createHash, randomBytes } from "node:crypto";
import sharp from "sharp";

// Small VPS (KVM 1): no libvips operation cache, one image at a time per call.
sharp.cache(false);
sharp.concurrency(1);

/** Longest edge we keep. next/image makes the responsive sizes from this master. */
export const MAX_EDGE = 2560;
/** Decompression-bomb guard: ~40 MP is far above any real photo we need. */
const MAX_INPUT_PIXELS = 40_000_000;

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

/**
 * Detect the real format from the file's first bytes. The browser-sent MIME type and the
 * extension are never trusted (an .svg/.html renamed to .jpg must be rejected).
 * @param {Buffer} buf
 * @returns {"jpeg" | "png" | "webp" | "avif" | "gif" | null}
 */
export function sniffImageType(buf) {
    if (buf.length < 16) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
    if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
    if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
    if (buf.toString("ascii", 0, 6) === "GIF87a" || buf.toString("ascii", 0, 6) === "GIF89a") return "gif";
    if (buf.toString("ascii", 4, 8) === "ftyp") {
        const brand = buf.toString("ascii", 8, 12);
        if (brand === "avif" || brand === "avis") return "avif";
    }
    return null;
}

export class MediaInputError extends Error {}

/**
 * Validate + normalise one upload:
 *   magic-byte check → decode with a pixel limit → auto-rotate (EXIF) → fit inside 2560px →
 *   WebP (metadata stripped: no GPS/camera EXIF leaks) + 8px blur placeholder.
 * @param {Buffer} input
 */
export async function processImage(input) {
    const originalFormat = sniffImageType(input);
    if (!originalFormat) throw new MediaInputError("This file isn't a JPEG, PNG, WebP, AVIF or GIF image.");

    let pipeline;
    let meta;
    try {
        pipeline = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error", animated: false });
        meta = await pipeline.metadata();
    } catch {
        throw new MediaInputError("The image could not be read — it may be damaged or too large (max 40 megapixels).");
    }
    if (!meta.width || !meta.height) throw new MediaInputError("The image has no dimensions.");
    if (Math.min(meta.width, meta.height) < 200) throw new MediaInputError("The image is too small (shortest side must be at least 200px).");

    let data;
    let info;
    try {
        ({ data, info } = await pipeline
            .rotate() // applies EXIF orientation, then the tag is dropped with the rest of the metadata
            .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 82, effort: 4, smartSubsample: true })
            .toBuffer({ resolveWithObject: true }));
    } catch {
        // Header was fine but the pixel data isn't (truncated / corrupt upload).
        throw new MediaInputError("The image is damaged or incomplete — export it again and retry.");
    }

    const blur = await sharp(data).resize(8, 8, { fit: "inside" }).webp({ quality: 40 }).toBuffer();

    return {
        buffer: data,
        width: info.width,
        height: info.height,
        bytes: data.length,
        format: "webp",
        originalFormat,
        blurDataURL: `data:image/webp;base64,${blur.toString("base64")}`,
        sha256: createHash("sha256").update(input).digest("hex"),
    };
}

/** "Club Lounge (final) 2.JPG" → "club-lounge-final-2-k3f9q2" (lowercase ASCII, unique-ish). */
export function mediaKeyFromName(originalName) {
    const base = String(originalName || "image")
        .replace(/\.[a-z0-9]{2,5}$/i, "")
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48)
        .replace(/-+$/, "");
    const suffix = randomBytes(5).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6).padEnd(6, "0");
    return `${base || "image"}-${suffix}`;
}
