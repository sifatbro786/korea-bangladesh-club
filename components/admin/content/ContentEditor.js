"use client";

import { useActionState, useCallback, useEffect, useMemo, useState } from "react";
import { entryEditorAction } from "@/app/admin/(panel)/collections/actions";
import { editorAction } from "@/app/admin/(panel)/pages/actions";
import { getContentSchema } from "@/lib/content-schemas";
import { getEntrySchema } from "@/lib/content-schemas/entries";
import { hasTranslatable } from "@/lib/content-schemas/fields";
import { Alert, Button } from "../ui";
import Fields from "./Fields";
import MediaPicker from "./MediaPicker";
import { listOp, normalize, setIn } from "./state";

/**
 * Schema-driven editor for one content document: English / Korean tabs, save draft, publish,
 * discard. The whole { en, ko } state is posted as JSON; the server validates it against the
 * same schema (lib/server/content-validation.js).
 *
 * @param {{
 *   docKey: string,
 *   initial: { en: object, ko: object | null },
 *   rev: number,
 *   hasDraft: boolean,
 *   canEdit: boolean,
 *   canPublish: boolean,
 *   media: { key: string, src: string, alt: string, width: number, height: number, source: string }[],
 *   entry?: { kind: string, key: string | null, published: boolean },
 * }} props
 * `entry` switches to collection-item mode (Phase 2.4): Save / Save & publish instead of the
 * draft workflow, the item's key locked after creation.
 */
export default function ContentEditor({
    docKey,
    initial,
    rev: initialRev,
    hasDraft,
    canEdit,
    canPublish,
    media,
    entry,
}) {
    const schema = entry ? getEntrySchema(entry.kind) : getContentSchema(docKey);
    const isNew = Boolean(entry && !entry.key);
    const [en, setEn] = useState(() => normalize(schema.fields, initial.en));
    const [ko, setKo] = useState(() => initial.ko ?? {});
    const [lang, setLang] = useState("en");
    const [dirty, setDirty] = useState(false);
    const [picker, setPicker] = useState(null);
    const [state, formAction, pending] = useActionState(
        entry ? entryEditorAction : editorAction,
        {},
    );
    const [intent, setIntent] = useState(null);

    // After a successful save/publish the server state is what's on screen; after "discard" the
    // page re-renders with the published version, so take the new props.
    const rev = state.rev ?? initialRev;
    const [lastAt, setLastAt] = useState(null);
    if (state.ok && state.at !== lastAt) {
        setLastAt(state.at);
        setDirty(false);
        if (state.reset) {
            setEn(normalize(schema.fields, initial.en));
            setKo(initial.ko ?? {});
        }
    }

    useEffect(() => {
        if (!dirty) return;
        const warn = (e) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    const mediaMap = useMemo(() => Object.fromEntries(media.map((m) => [m.key, m])), [media]);
    const errors = useMemo(() => state.fieldErrors ?? {}, [state.fieldErrors]);
    const errorCount = (prefix) =>
        Object.keys(errors).filter((k) => k.startsWith(`${prefix}.`)).length;

    const set = useCallback((which, path, value) => {
        (which === "ko" ? setKo : setEn)((doc) => setIn(doc, path, value));
        setDirty(true);
    }, []);
    const list = useCallback((path, op) => {
        setEn((doc) => listOp(doc, path, op));
        setKo((doc) => listOp(doc, path, op));
        setDirty(true);
    }, []);

    const translatable = Object.values(schema.fields).some(hasTranslatable);
    const ctx = {
        en,
        ko,
        lang,
        isNew,
        disabled: !canEdit || pending,
        errors,
        media: mediaMap,
        set,
        list,
        pick: setPicker,
    };
    const payload = JSON.stringify({ en, ko });

    const tabs = [
        { id: "en", label: "English", errors: errorCount("en") },
        ...(translatable ? [{ id: "ko", label: "Korean", errors: errorCount("ko") }] : []),
    ];

    return (
        <form action={formAction} className="pb-24">
            {entry ? (
                <>
                    <input type="hidden" name="kind" value={entry.kind} />
                    <input type="hidden" name="key" value={entry.key ?? ""} />
                </>
            ) : (
                <input type="hidden" name="key" value={docKey} />
            )}
            <input type="hidden" name="rev" value={rev} />
            <input type="hidden" name="payload" value={payload} />

            <div
                role="tablist"
                aria-label="Language"
                className="mb-6 flex gap-1 border-b border-line"
            >
                {tabs.map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        role="tab"
                        id={`tab-${t.id}`}
                        aria-selected={lang === t.id}
                        aria-controls="editor-panel"
                        onClick={() => setLang(t.id)}
                        className="-mb-px flex h-10 items-center gap-2 border-b-2 border-transparent px-3 text-[14px] text-ink-2 hover:text-ink aria-selected:border-primary aria-selected:font-medium aria-selected:text-ink"
                    >
                        {t.label}
                        {t.errors ? (
                            <span className="rounded-sm bg-danger-soft px-1.5 text-[12px] text-danger">
                                {t.errors}
                            </span>
                        ) : null}
                    </button>
                ))}
            </div>

            <div
                id="editor-panel"
                role="tabpanel"
                aria-labelledby={`tab-${lang}`}
                className="space-y-6"
            >
                {lang === "ko" ? (
                    <Alert tone="warning">
                        Only text that changes between languages is shown. Empty fields fall back to
                        English. Links, images and order come from the English tab.
                    </Alert>
                ) : null}
                <Fields fields={schema.fields} path={[]} ctx={ctx} />
                {!translatable && lang === "ko" ? (
                    <p className="text-ink-3">Nothing in this document is translated.</p>
                ) : null}
            </div>

            {canEdit ? (
                <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-panel/95 backdrop-blur-sm lg:left-62">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-6 py-3">
                        <div className="mr-auto min-w-0 text-[13px]" aria-live="polite">
                            {state.error ? (
                                <span className="text-danger">{state.error}</span>
                            ) : state.ok && !dirty ? (
                                <span className="text-success">{state.message}</span>
                            ) : dirty ? (
                                <span className="text-warning">Unsaved changes</span>
                            ) : entry ? (
                                <span className="text-ink-3">
                                    {isNew
                                        ? "New items start unpublished."
                                        : entry.published
                                          ? "Live on the website — saving updates it immediately."
                                          : "Not published yet."}
                                </span>
                            ) : (
                                <span className="text-ink-3">
                                    {hasDraft
                                        ? "Editing the saved draft."
                                        : "Editing the published version."}
                                </span>
                            )}
                        </div>
                        {state.conflict ? (
                            <button
                                type="button"
                                onClick={() => location.reload()}
                                className="text-[13px] font-medium text-primary hover:underline"
                            >
                                Reload
                            </button>
                        ) : null}
                        {entry ? (
                            <>
                                <Button
                                    type="submit"
                                    name="intent"
                                    value="save"
                                    variant={
                                        canPublish && !entry.published ? "secondary" : "primary"
                                    }
                                    disabled={pending}
                                    onClick={() => setIntent("save")}
                                >
                                    {pending && intent === "save"
                                        ? "Saving…"
                                        : isNew
                                          ? "Create"
                                          : "Save"}
                                </Button>
                                {canPublish && !entry.published ? (
                                    <Button
                                        type="submit"
                                        name="intent"
                                        value="save_publish"
                                        disabled={pending}
                                        onClick={() => setIntent("save_publish")}
                                    >
                                        {pending && intent === "save_publish"
                                            ? "Publishing…"
                                            : isNew
                                              ? "Create & publish"
                                              : "Save & publish"}
                                    </Button>
                                ) : null}
                            </>
                        ) : null}
                        {!entry && hasDraft && !dirty ? (
                            <Button
                                type="submit"
                                name="intent"
                                value="discard"
                                variant="ghost"
                                disabled={pending}
                                onClick={(e) => {
                                    if (
                                        !confirm(
                                            "Discard the draft and go back to the published version?",
                                        )
                                    )
                                        e.preventDefault();
                                }}
                            >
                                Discard draft
                            </Button>
                        ) : null}
                        {!entry ? (
                            <Button
                                type="submit"
                                name="intent"
                                value="save"
                                variant="secondary"
                                disabled={pending}
                                onClick={() => setIntent("save")}
                            >
                                {pending && intent === "save" ? "Saving…" : "Save draft"}
                            </Button>
                        ) : null}
                        {!entry && canPublish ? (
                            <Button
                                type="submit"
                                name="intent"
                                value="publish"
                                disabled={pending}
                                onClick={() => setIntent("publish")}
                            >
                                {pending && intent === "publish" ? "Publishing…" : "Publish"}
                            </Button>
                        ) : null}
                    </div>
                </div>
            ) : (
                <p className="mt-8 text-[13px] text-ink-3">
                    Your role can view content but not edit it.
                </p>
            )}

            <MediaPicker items={media} request={picker} onClose={() => setPicker(null)} />
        </form>
    );
}
