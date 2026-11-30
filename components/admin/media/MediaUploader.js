"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { buttonClass } from "../ui";

const ENDPOINT = "/api/admin/media";
const REFRESH = "/api/admin/auth/refresh";
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";

/** XHR (not fetch) for upload progress. Resolves { status, body }. */
function send(file, onProgress) {
    return new Promise((resolve) => {
        const xhr = new XMLHttpRequest();
        const form = new FormData();
        form.append("file", file);
        xhr.open("POST", ENDPOINT);
        xhr.responseType = "json";
        xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
        xhr.onload = () => resolve({ status: xhr.status, body: xhr.response ?? {} });
        xhr.onerror = () => resolve({ status: 0, body: { error: "Network error — check your connection." } });
        xhr.send(form);
    });
}

async function upload(file, onProgress) {
    let res = await send(file, onProgress);
    if (res.status === 401) {
        // Access token expired mid-session: rotate once and retry.
        const refreshed = await fetch(REFRESH, { method: "POST", credentials: "same-origin", cache: "no-store" });
        if (refreshed.ok) res = await send(file, onProgress);
    }
    return res;
}

/**
 * Drag-and-drop / picker uploader. Files go one at a time (gentle on a 1-vCPU VPS), each with
 * its own progress and result. Server does the real validation; the checks here only save a
 * pointless upload.
 * @param {{ maxMb: number }} props
 */
export default function MediaUploader({ maxMb }) {
    const router = useRouter();
    const inputId = useId();
    const inputRef = useRef(null);
    const [items, setItems] = useState([]);
    const [busy, setBusy] = useState(false);
    const [dragging, setDragging] = useState(false);

    const patch = (id, values) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...values } : it)));

    async function handleFiles(fileList) {
        const files = [...fileList];
        if (!files.length || busy) return;
        const queued = files.map((file, i) => ({ id: `${Date.now()}-${i}`, file, name: file.name, progress: 0, state: "queued", message: "" }));
        setItems((list) => [...queued, ...list].slice(0, 30));
        setBusy(true);

        let changed = false;
        for (const it of queued) {
            if (it.file.type && !ACCEPT.split(",").includes(it.file.type)) {
                patch(it.id, { state: "error", message: "Not a JPEG, PNG, WebP, AVIF or GIF image." });
                continue;
            }
            if (it.file.size > maxMb * 1024 * 1024) {
                patch(it.id, { state: "error", message: `Larger than ${maxMb} MB — export a smaller version.` });
                continue;
            }
            patch(it.id, { state: "uploading" });
            const res = await upload(it.file, (p) => patch(it.id, { progress: p }));
            if (res.status === 201 || res.status === 200) {
                changed = true;
                patch(it.id, {
                    state: res.body.duplicate ? "duplicate" : "done",
                    progress: 1,
                    key: res.body.media?.key,
                    message: res.body.duplicate ? "Already in the library." : "Uploaded — add alt text.",
                });
            } else {
                patch(it.id, { state: "error", message: res.body?.error ?? `Upload failed (${res.status}).` });
            }
        }
        setBusy(false);
        if (inputRef.current) inputRef.current.value = "";
        if (changed) router.refresh();
    }

    return (
        <section aria-labelledby={`${inputId}-title`} className="rounded-md border border-line bg-panel p-5">
            <h2 id={`${inputId}-title`} className="text-[15px] font-semibold text-ink">
                Upload images
            </h2>
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    handleFiles(e.dataTransfer.files);
                }}
                className={`mt-3 flex flex-col items-center justify-center gap-3 rounded-md border border-dashed px-6 py-8 text-center transition-colors ${
                    dragging ? "border-primary bg-primary/5" : "border-line-strong bg-canvas"
                }`}
            >
                <p className="text-[14px] text-ink-2">Drop photos here, or</p>
                <label htmlFor={inputId} className={buttonClass("primary", busy ? "pointer-events-none opacity-60" : "cursor-pointer")}>
                    {busy ? "Uploading…" : "Choose files"}
                </label>
                <input
                    ref={inputRef}
                    id={inputId}
                    type="file"
                    accept={ACCEPT}
                    multiple
                    disabled={busy}
                    className="sr-only"
                    onChange={(e) => handleFiles(e.target.files)}
                />
                <p className="text-[13px] text-ink-3">JPEG, PNG, WebP, AVIF or GIF · up to {maxMb} MB each · at least 200px on the short side</p>
            </div>

            {items.length ? (
                <ul className="mt-4 divide-y divide-line" aria-live="polite">
                    {items.map((it) => (
                        <li key={it.id} className="flex items-center gap-4 py-2.5 text-[14px]">
                            <span className="min-w-0 flex-1 truncate text-ink">{it.name}</span>
                            {it.state === "uploading" || it.state === "queued" ? (
                                <span className="flex w-40 items-center gap-2">
                                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-sunken">
                                        <span className="block h-full bg-primary transition-[width]" style={{ width: `${Math.round(it.progress * 100)}%` }} />
                                    </span>
                                    <span className="w-9 text-right text-[12px] tabular-nums text-ink-3">
                                        {it.state === "queued" ? "—" : `${Math.round(it.progress * 100)}%`}
                                    </span>
                                </span>
                            ) : (
                                <span className={`text-[13px] ${it.state === "error" ? "text-danger" : it.state === "duplicate" ? "text-warning" : "text-success"}`}>
                                    {it.message}
                                </span>
                            )}
                            {it.key ? (
                                <Link href={`/admin/media/${it.key}`} className="shrink-0 text-[13px] font-medium text-primary hover:underline">
                                    Edit details
                                </Link>
                            ) : null}
                        </li>
                    ))}
                </ul>
            ) : null}
        </section>
    );
}
