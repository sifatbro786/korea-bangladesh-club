"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { updateMediaAction } from "@/app/admin/(panel)/media/actions";
import { Alert, Button, TextField } from "../ui";
import { GRADE_OPTIONS } from "./labels";

/** "center 35%" / "42% 18%" / "left top" → { x, y } in percent. */
function parsePosition(value) {
    const words = { left: 0, top: 0, center: 50, right: 100, bottom: 100 };
    const [a = "center", b = "center"] = String(value || "center").trim().split(/\s+/);
    const num = (v) => (v.endsWith("%") ? Number.parseFloat(v) : (words[v] ?? 50));
    // CSS order is x y, but a single vertical keyword ("top") means y.
    if ((a === "top" || a === "bottom") && !b.endsWith("%")) return { x: num(b), y: num(a) };
    return { x: num(a), y: num(b) };
}

const round = (n) => Math.round(Math.min(100, Math.max(0, n)));
const PREVIEWS = [
    { label: "Wide 16:9", ratio: "aspect-video" },
    { label: "Card 4:3", ratio: "aspect-[4/3]" },
    { label: "Portrait 4:5", ratio: "aspect-[4/5]" },
    { label: "Square", ratio: "aspect-square" },
];

function TextArea({ label, name, defaultValue, error, hint, lang, rows = 3 }) {
    const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
    return (
        <div>
            <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-ink">
                {label}
            </label>
            <textarea
                id={name}
                name={name}
                lang={lang}
                rows={rows}
                maxLength={500}
                defaultValue={defaultValue}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                className={`block w-full rounded-md border bg-panel px-3 py-2 text-[15px] text-ink placeholder:text-ink-3 hover:border-line-strong focus:border-primary focus:outline-none ${
                    error ? "border-danger" : "border-line"
                }`}
            />
            {hint && !error ? (
                <p id={`${name}-hint`} className="mt-1.5 text-[13px] text-ink-3">
                    {hint}
                </p>
            ) : null}
            {error ? (
                <p id={`${name}-error`} className="mt-1.5 text-[13px] text-danger">
                    {error}
                </p>
            ) : null}
        </div>
    );
}

/**
 * Edit alt text (EN/KO), grade, credit and focal point. The focal point is set by clicking
 * (or arrow keys) on the image; the crops below show how the site's frames will cut it.
 * @param {{ media: ReturnType<typeof import("@/lib/server/media/library").toAdminMedia>, canEdit: boolean }} props
 */
export default function MediaEditForm({ media, canEdit }) {
    const [state, formAction, pending] = useActionState(updateMediaAction, {});
    const [focus, setFocus] = useState(() => parsePosition(media.objectPosition));
    const [touched, setTouched] = useState(false);
    const position = touched ? `${round(focus.x)}% ${round(focus.y)}%` : media.objectPosition;
    const fe = state.fieldErrors ?? {};

    const setFrom = (e) => {
        const box = e.currentTarget.getBoundingClientRect();
        setFocus({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 });
        setTouched(true);
    };
    const onKey = (e) => {
        const step = e.shiftKey ? 10 : 2;
        const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (!d) return;
        e.preventDefault();
        setFocus((f) => ({ x: round(f.x + d[0]), y: round(f.y + d[1]) }));
        setTouched(true);
    };

    return (
        <form action={formAction} className="space-y-8">
            <input type="hidden" name="key" value={media.key} />
            <input type="hidden" name="objectPosition" value={position} />

            <div>
                <p id="focal-label" className="mb-2 text-sm font-medium text-ink">
                    Focal point
                </p>
                <div
                    role={canEdit ? "slider" : undefined}
                    tabIndex={canEdit ? 0 : undefined}
                    aria-labelledby="focal-label"
                    aria-describedby="focal-hint"
                    aria-valuetext={`${round(focus.x)}% across, ${round(focus.y)}% down`}
                    onClick={canEdit ? setFrom : undefined}
                    onKeyDown={canEdit ? onKey : undefined}
                    className={`relative overflow-hidden rounded-md bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${canEdit ? "cursor-crosshair" : ""}`}
                    style={{ aspectRatio: `${media.width} / ${media.height}`, width: `min(100%, ${Math.round((520 * media.width) / media.height)}px)` }}
                >
                    <Image
                        src={media.src}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 640px, 100vw"
                        quality={75}
                        className="pointer-events-none object-cover select-none"
                        {...(media.blurDataURL ? { placeholder: "blur", blurDataURL: media.blurDataURL } : {})}
                    />
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.45),0_2px_8px_rgb(0_0_0/0.35)]"
                        style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
                    >
                        <span className="absolute inset-[9px] rounded-full bg-white" />
                    </span>
                </div>
                <p id="focal-hint" className="mt-2 text-[13px] text-ink-3">
                    {canEdit ? "Click the most important part (usually a face). Arrow keys nudge it; Shift moves faster. " : ""}
                    Current: <span className="tabular-nums">{position}</span>
                </p>

                <ul className="mt-4 grid grid-cols-4 items-end gap-3" aria-label="Crop previews">
                    {PREVIEWS.map((p) => (
                        <li key={p.label}>
                            <div className={`relative overflow-hidden rounded-sm bg-sunken ${p.ratio}`}>
                                <Image src={media.src} alt="" fill sizes="160px" quality={60} className="object-cover" style={{ objectPosition: position }} />
                            </div>
                            <p className="mt-1 text-[12px] text-ink-3">{p.label}</p>
                        </li>
                    ))}
                </ul>
            </div>

            <fieldset disabled={!canEdit || pending} className="space-y-5">
                <TextArea
                    label="Alt text — English"
                    name="altEn"
                    lang="en"
                    defaultValue={media.alt.en}
                    error={fe.altEn}
                    hint="Describe what the photo shows for someone who can't see it. Leave empty only for pure decoration."
                />
                <TextArea label="Alt text — Korean" name="altKo" lang="ko" defaultValue={media.alt.ko} error={fe.altKo} hint="Optional. Empty = the English text is used on /ko pages." />

                <div>
                    <label htmlFor="grade" className="mb-1.5 block text-sm font-medium text-ink">
                        Photo treatment
                    </label>
                    <select
                        id="grade"
                        name="grade"
                        defaultValue={media.grade}
                        aria-describedby="grade-hint"
                        className="block h-10 w-full rounded-md border border-line bg-panel px-3 text-[15px] text-ink hover:border-line-strong focus:border-primary focus:outline-none"
                    >
                        {GRADE_OPTIONS.map((g) => (
                            <option key={g.value} value={g.value}>
                                {g.label} — {g.hint}
                            </option>
                        ))}
                    </select>
                    <p id="grade-hint" className="mt-1.5 text-[13px] text-ink-3">
                        Applied with CSS on the website, so the file itself never changes.
                    </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                    <TextField label="Credit — photographer" name="creditName" defaultValue={media.credit?.name ?? ""} error={fe.creditName} maxLength={120} />
                    <TextField
                        label="Credit — link"
                        name="creditUrl"
                        type="url"
                        inputMode="url"
                        placeholder="https://"
                        defaultValue={media.credit?.url ?? ""}
                        error={fe.creditUrl}
                        maxLength={500}
                    />
                </div>
            </fieldset>

            {state.error ? <Alert>{state.error}</Alert> : null}
            {state.ok ? <Alert tone={state.message?.startsWith("Saved —") ? "warning" : "success"}>{state.message}</Alert> : null}

            {canEdit ? (
                <Button type="submit" disabled={pending}>
                    {pending ? "Saving…" : "Save changes"}
                </Button>
            ) : (
                <p className="text-[13px] text-ink-3">Your role can view images but not edit them.</p>
            )}
        </form>
    );
}
