"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { buttonClass } from "../ui";

/**
 * Library picker in a native <dialog> (focus trap, Esc, backdrop for free).
 * `request` = { onSelect } while open, null when closed.
 * @param {{ items: { key: string, src: string, alt: string, width: number, height: number, source: string }[], request: { onSelect: (key: string) => void } | null, onClose: () => void }} props
 */
export default function MediaPicker({ items, request, onClose }) {
    const ref = useRef(null);
    const [q, setQ] = useState("");

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (request && !dialog.open) dialog.showModal();
        if (!request && dialog.open) dialog.close();
    }, [request]);

    const shown = useMemo(() => {
        const term = q.trim().toLowerCase();
        const list = term ? items.filter((m) => m.key.includes(term) || m.alt.toLowerCase().includes(term)) : items;
        return list.slice(0, 120);
    }, [items, q]);

    return (
        <dialog
            ref={ref}
            onClose={() => {
                setQ("");
                onClose();
            }}
            aria-labelledby="picker-title"
            className="m-auto w-[min(960px,calc(100vw-2rem))] rounded-md border border-line bg-panel p-0 text-ink shadow-pop backdrop:bg-ink/40"
        >
            <div className="flex items-center gap-4 border-b border-line px-5 py-4">
                <h2 id="picker-title" className="text-[15px] font-semibold">
                    Choose an image
                </h2>
                <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search alt text or id…"
                    aria-label="Search images"
                    className="h-9 flex-1 rounded-md border border-line bg-panel px-3 text-[14px] placeholder:text-ink-3 focus:border-primary focus:outline-none"
                />
                <a href="/admin/media" target="_blank" rel="noopener" className="text-[13px] text-primary hover:underline">
                    Upload new ↗
                </a>
                <button type="button" onClick={() => ref.current?.close()} className={buttonClass("ghost", "h-9 px-3")}>
                    Close
                </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto p-5">
                {shown.length ? (
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                        {shown.map((m) => (
                            <li key={m.key}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        request?.onSelect(m.key);
                                        ref.current?.close();
                                    }}
                                    className="group block w-full rounded-md border border-line p-1.5 text-left hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
                                >
                                    <span className="relative block aspect-[4/3] overflow-hidden rounded-sm bg-sunken">
                                        <Image src={m.src} alt="" fill sizes="180px" quality={60} className="object-cover" />
                                    </span>
                                    <span className="mt-1.5 block truncate text-[12px] text-ink-2 group-hover:text-ink">{m.alt || m.key}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="py-10 text-center text-ink-3">{items.length ? "No images match." : "The library is empty — upload images first."}</p>
                )}
                {shown.length === 120 ? <p className="mt-4 text-center text-[13px] text-ink-3">Showing the first 120 — search to narrow it down.</p> : null}
            </div>
        </dialog>
    );
}
