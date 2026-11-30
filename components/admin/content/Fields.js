"use client";

import Image from "next/image";
import { useId } from "react";
import { hasTranslatable, isShown } from "@/lib/content-schemas/fields";
import { getIn, pathKey } from "./state";

/**
 * Schema-driven field renderers. `ctx` (from ContentEditor):
 *   en, ko, lang ("en" | "ko"), disabled, errors, media (key → item),
 *   set(lang, path, value), list(path, op), pick({ onSelect, multiple })
 * On the Korean tab only translatable fields render; the English value is the placeholder,
 * and lists can't be added to / reordered (that happens on the English tab, for both).
 */

const INPUT =
    "block w-full rounded-md border bg-panel px-3 text-[15px] text-ink placeholder:text-ink-3 transition-colors hover:border-line-strong focus:border-primary focus:outline-none disabled:bg-sunken disabled:text-ink-2";

function Label({ id, def, children }) {
    return (
        <label htmlFor={id} className="mb-1.5 flex items-baseline gap-2 text-sm font-medium text-ink">
            {children ?? def.label}
            {def.required ? <span className="text-[12px] font-normal text-ink-3">required</span> : null}
        </label>
    );
}

function Help({ id, def, error }) {
    if (error)
        return (
            <p id={`${id}-msg`} className="mt-1.5 text-[13px] text-danger">
                {error}
            </p>
        );
    if (def.hint)
        return (
            <p id={`${id}-msg`} className="mt-1.5 text-[13px] text-ink-3">
                {def.hint}
            </p>
        );
    return null;
}

const smallBtn = "inline-flex h-8 items-center rounded-md px-2.5 text-[13px] text-ink-2 hover:bg-sunken hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent";

/** Text-like leaf (text, textarea, url, href, email, phone, number). */
function TextLeaf({ def, path, ctx }) {
    const id = useId();
    const ko = ctx.lang === "ko";
    const value = getIn(ko ? ctx.ko : ctx.en, path);
    const english = ko ? getIn(ctx.en, path) : null;
    const error = ctx.errors[pathKey(ctx.lang, path)];
    const locked = def.lockAfterCreate && !ctx.isNew;
    const props = {
        id,
        disabled: ctx.disabled || locked,
        readOnly: locked || undefined,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": `${id}-msg`,
        lang: ko ? "ko" : undefined,
        placeholder: ko ? english || "" : def.placeholder,
        maxLength: def.max,
        className: `${INPUT} ${error ? "border-danger" : "border-line"} ${def.type === "textarea" ? "py-2" : "h-10"}`,
    };
    const onChange = (e) => {
        const raw = e.target.value;
        ctx.set(ctx.lang, path, def.type === "number" ? (raw === "" ? (def.nullable ? null : 0) : Number(raw)) : raw);
    };
    const type = { url: "url", href: "text", email: "email", phone: "tel", number: "number", date: "date" }[def.type] ?? "text";

    return (
        <div>
            <Label id={id} def={ko ? { ...def, required: false } : def} />
            {def.type === "textarea" ? (
                <textarea rows={def.rows} value={value ?? ""} onChange={onChange} {...props} />
            ) : (
                <input type={type} value={value ?? ""} onChange={onChange} inputMode={def.type === "url" ? "url" : undefined} {...props} />
            )}
            <Help id={id} def={locked ? { ...def, hint: "Can't be changed after the item is created (it is part of the page address)." } : def} error={error} />
        </div>
    );
}

function BooleanLeaf({ def, path, ctx }) {
    const id = useId();
    return (
        <label htmlFor={id} className="flex items-center gap-2.5 text-[14px] text-ink">
            <input id={id} type="checkbox" checked={Boolean(getIn(ctx.en, path))} disabled={ctx.disabled} onChange={(e) => ctx.set("en", path, e.target.checked)} className="size-4 accent-primary" />
            {def.label}
        </label>
    );
}

function SelectLeaf({ def, path, ctx }) {
    const id = useId();
    const error = ctx.errors[pathKey("en", path)];
    return (
        <div>
            <Label id={id} def={def} />
            <select
                id={id}
                value={getIn(ctx.en, path) ?? ""}
                disabled={ctx.disabled}
                onChange={(e) => ctx.set("en", path, e.target.value === "" && def.nullable ? null : e.target.value)}
                className={`${INPUT} h-10 ${error ? "border-danger" : "border-line"}`}
            >
                {def.nullable ? <option value="">—</option> : null}
                {def.options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
            <Help id={id} def={def} error={error} />
        </div>
    );
}

/** Stacked lines (e.g. a two-line title). */
function LinesLeaf({ def, path, ctx }) {
    const id = useId();
    const ko = ctx.lang === "ko";
    const enLines = getIn(ctx.en, path) ?? [];
    const lines = ko ? enLines.map((_, i) => getIn(ctx.ko, [...path, i]) ?? "") : enLines.length ? enLines : [""];
    const error = ctx.errors[pathKey(ctx.lang, path)] ?? Object.entries(ctx.errors).find(([k]) => k.startsWith(`${pathKey(ctx.lang, path)}.`))?.[1];
    const unit = def.multiline ? "Paragraph" : "Line";

    return (
        <div>
            <Label id={`${id}-0`} def={ko ? { ...def, required: false } : def} />
            <div className="space-y-2">
                {lines.map((line, i) => (
                    <div key={i} className="flex items-start gap-2">
                        {(() => {
                            const props = {
                                id: `${id}-${i}`,
                                value: line ?? "",
                                disabled: ctx.disabled,
                                maxLength: def.max,
                                lang: ko ? "ko" : undefined,
                                placeholder: ko ? enLines[i] : `${unit} ${i + 1}`,
                                "aria-label": i ? `${def.label}, ${unit.toLowerCase()} ${i + 1}` : undefined,
                                onChange: (e) => ctx.set(ctx.lang, [...path, i], e.target.value),
                                className: `${INPUT} ${def.multiline ? "py-2" : "h-10"} ${error ? "border-danger" : "border-line"}`,
                            };
                            return def.multiline ? <textarea rows={4} {...props} /> : <input {...props} />;
                        })()}
                        {!ko && lines.length > 1 ? (
                            <button type="button" className={smallBtn} disabled={ctx.disabled} onClick={() => ctx.list(path, { type: "remove", index: i })} aria-label={`Remove ${unit.toLowerCase()} ${i + 1}`}>
                                Remove
                            </button>
                        ) : null}
                    </div>
                ))}
            </div>
            {!ko && lines.length < def.maxItems ? (
                <button type="button" className={`${smallBtn} mt-1.5 -ml-2.5`} disabled={ctx.disabled} onClick={() => ctx.set("en", [...path, lines.length], "")}>
                    + Add {unit.toLowerCase()}
                </button>
            ) : null}
            <Help id={`${id}-0`} def={def} error={error} />
        </div>
    );
}

function Thumb({ item, className = "" }) {
    return (
        <span className={`relative block overflow-hidden rounded-sm bg-sunken ${className}`}>
            {item ? <Image src={item.src} alt="" fill sizes="160px" quality={60} className="object-cover" /> : <span className="grid h-full place-items-center text-[12px] text-ink-3">Missing</span>}
        </span>
    );
}

function ImageLeaf({ def, path, ctx }) {
    const id = useId();
    const value = getIn(ctx.en, path);
    const item = value ? ctx.media[value] : null;
    const error = ctx.errors[pathKey("en", path)];
    return (
        <div>
            <p id={id} className="mb-1.5 text-sm font-medium text-ink">
                {def.label}
                {def.required ? <span className="ml-2 text-[12px] font-normal text-ink-3">required</span> : null}
            </p>
            <div className={`flex items-center gap-4 rounded-md border p-2.5 ${error ? "border-danger" : "border-line"}`}>
                <Thumb item={value ? item : undefined} className="h-16 w-24 shrink-0" />
                <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] text-ink">{value ? item?.alt || value : "No image chosen"}</p>
                    {value ? <p className="truncate text-[12px] text-ink-3">{value}</p> : null}
                </div>
                <button type="button" className={smallBtn} disabled={ctx.disabled} aria-describedby={id} onClick={() => ctx.pick({ onSelect: (key) => ctx.set("en", path, key) })}>
                    {value ? "Change" : "Choose"}
                </button>
                {value && !def.required ? (
                    <button type="button" className={smallBtn} disabled={ctx.disabled} onClick={() => ctx.set("en", path, null)}>
                        Remove
                    </button>
                ) : null}
            </div>
            <Help id={id} def={def} error={error} />
        </div>
    );
}

function ImagesLeaf({ def, path, ctx }) {
    const id = useId();
    const list = getIn(ctx.en, path) ?? [];
    const error = ctx.errors[pathKey("en", path)];
    return (
        <div>
            <p id={id} className="mb-1.5 text-sm font-medium text-ink">
                {def.label} <span className="font-normal text-ink-3">({list.length})</span>
            </p>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {list.map((key, i) => (
                    <li key={`${key}-${i}`} className="rounded-md border border-line p-1.5">
                        <Thumb item={ctx.media[key]} className="aspect-[4/3]" />
                        <div className="mt-1 flex justify-between">
                            <button type="button" className={smallBtn} disabled={ctx.disabled || i === 0} onClick={() => ctx.list(path, { type: "move", index: i, to: i - 1 })} aria-label={`Move image ${i + 1} earlier`}>
                                ←
                            </button>
                            <button type="button" className={smallBtn} disabled={ctx.disabled} onClick={() => ctx.list(path, { type: "remove", index: i })} aria-label={`Remove image ${i + 1}`}>
                                Remove
                            </button>
                            <button type="button" className={smallBtn} disabled={ctx.disabled || i === list.length - 1} onClick={() => ctx.list(path, { type: "move", index: i, to: i + 1 })} aria-label={`Move image ${i + 1} later`}>
                                →
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
            {list.length < def.maxItems ? (
                <button type="button" className={`${smallBtn} mt-2 -ml-2.5`} disabled={ctx.disabled} onClick={() => ctx.pick({ onSelect: (key) => ctx.set("en", [...path, list.length], key) })}>
                    + Add image
                </button>
            ) : null}
            <Help id={id} def={def} error={error} />
        </div>
    );
}

function ListField({ def, path, ctx }) {
    const ko = ctx.lang === "ko";
    const items = getIn(ctx.en, path) ?? [];
    const error = ctx.errors[pathKey(ctx.lang, path)];
    const canChange = !ko && !def.fixed && !ctx.disabled;

    return (
        <fieldset className="min-w-0 rounded-md border border-line">
            <legend className="ml-3 px-1.5 text-sm font-semibold text-ink">
                {def.label} <span className="font-normal text-ink-3">({items.length})</span>
            </legend>
            {def.hint ? <p className="px-4 pt-1 text-[13px] text-ink-3">{def.hint}</p> : null}
            {error ? <p className="px-4 pt-1 text-[13px] text-danger">{error}</p> : null}
            <ol className="space-y-3 p-3">
                {items.map((item, i) => {
                    const title = (def.itemLabel && item?.[def.itemLabel]) || `Item ${i + 1}`;
                    const hasError = Object.keys(ctx.errors).some((k) => k.startsWith(`${pathKey(ctx.lang, [...path, i])}.`) || k === pathKey(ctx.lang, [...path, i]));
                    return (
                        <li key={i}>
                            <details open={hasError || undefined} className="group rounded-md border border-line bg-canvas open:bg-panel">
                                <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2 [&::-webkit-details-marker]:hidden">
                                    <span aria-hidden="true" className="text-ink-3 transition-transform group-open:rotate-90">
                                        ›
                                    </span>
                                    <span className={`min-w-0 flex-1 truncate text-[14px] ${hasError ? "text-danger" : "text-ink"}`}>
                                        {Array.isArray(title) ? title.join(" ") : String(title)}
                                    </span>
                                    {canChange ? (
                                        <span className="flex shrink-0 gap-0.5">
                                            <button type="button" className={smallBtn} disabled={i === 0} onClick={(e) => (e.preventDefault(), ctx.list(path, { type: "move", index: i, to: i - 1 }))} aria-label={`Move “${title}” up`}>
                                                ↑
                                            </button>
                                            <button type="button" className={smallBtn} disabled={i === items.length - 1} onClick={(e) => (e.preventDefault(), ctx.list(path, { type: "move", index: i, to: i + 1 }))} aria-label={`Move “${title}” down`}>
                                                ↓
                                            </button>
                                            <button
                                                type="button"
                                                className={`${smallBtn} hover:text-danger`}
                                                disabled={items.length <= (def.min ?? 0)}
                                                onClick={(e) => (e.preventDefault(), ctx.list(path, { type: "remove", index: i }))}
                                                aria-label={`Remove “${title}”`}
                                            >
                                                Remove
                                            </button>
                                        </span>
                                    ) : null}
                                </summary>
                                <div className="space-y-4 border-t border-line px-4 py-4">
                                    <Fields fields={def.fields} path={[...path, i]} ctx={ctx} />
                                </div>
                            </details>
                        </li>
                    );
                })}
            </ol>
            {canChange && items.length < def.maxItems ? (
                <div className="border-t border-line px-3 py-2">
                    <button type="button" className={smallBtn} onClick={() => ctx.list(path, { type: "add", item: structuredClone(def.newItem ?? {}) })}>
                        + Add {def.itemName ?? "item"}
                    </button>
                </div>
            ) : null}
        </fieldset>
    );
}

function GroupField({ def, path, ctx }) {
    return (
        <fieldset className="min-w-0 space-y-4 rounded-md border border-line px-4 pt-2 pb-4">
            <legend className="px-1.5 text-sm font-semibold text-ink">{def.label}</legend>
            {def.hint ? <p className="text-[13px] text-ink-3">{def.hint}</p> : null}
            <Fields fields={def.fields} path={path} ctx={ctx} />
        </fieldset>
    );
}

function FieldSwitch({ def, path, ctx }) {
    switch (def.type) {
        case "group":
            return <GroupField def={def} path={path} ctx={ctx} />;
        case "list":
            return <ListField def={def} path={path} ctx={ctx} />;
        case "lines":
            return <LinesLeaf def={def} path={path} ctx={ctx} />;
        case "image":
            return <ImageLeaf def={def} path={path} ctx={ctx} />;
        case "images":
            return <ImagesLeaf def={def} path={path} ctx={ctx} />;
        case "boolean":
            return <BooleanLeaf def={def} path={path} ctx={ctx} />;
        case "select":
            return <SelectLeaf def={def} path={path} ctx={ctx} />;
        default:
            return <TextLeaf def={def} path={path} ctx={ctx} />;
    }
}

/** Render a set of fields at `path` for the current tab. */
export default function Fields({ fields, path, ctx }) {
    const siblings = getIn(ctx.en, path);
    const visible = Object.entries(fields).filter(([, def]) => isShown(def, siblings) && (ctx.lang === "ko" ? hasTranslatable(def) : true));
    return visible.map(([key, def]) => <FieldSwitch key={key} def={def} path={[...path, key]} ctx={ctx} />);
}
