import { emptyValue } from "@/lib/content-schemas/fields";

/** Immutable path helpers for the editor state (paths are arrays of keys / indexes). */

export function getIn(obj, path) {
    let cur = obj;
    for (const k of path) {
        if (cur == null) return undefined;
        cur = cur[k];
    }
    return cur;
}

export function setIn(obj, path, value) {
    if (!path.length) return value;
    const [head, ...rest] = path;
    const base = obj ?? (typeof head === "number" ? [] : {});
    const copy = Array.isArray(base) ? [...base] : { ...base };
    if (Array.isArray(copy) && typeof head === "number") while (copy.length < head) copy.push(null);
    copy[head] = setIn(base[head], rest, value);
    return copy;
}

/** Apply a list operation to the array at `path` (used on English AND Korean so they stay aligned). */
export function listOp(obj, path, op) {
    const list = getIn(obj, path);
    if (!Array.isArray(list)) return obj; // Korean may have no overrides for this list yet: nothing to align
    const next = [...list];
    if (op.type === "add") next.push(op.item ?? null);
    else if (op.type === "remove") next.splice(op.index, 1);
    else if (op.type === "move") {
        if (op.to < 0) return obj;
        // Korean arrays can be shorter than English (trailing items untranslated): pad, then move.
        while (next.length <= Math.max(op.index, op.to)) next.push(null);
        const [item] = next.splice(op.index, 1);
        next.splice(op.to, 0, item);
    }
    return setIn(obj, path, next);
}

/** Fill fields the schema describes but the stored document lacks (older docs, new fields). */
export function normalize(fields, value) {
    const out = value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
    for (const [key, def] of Object.entries(fields)) {
        const v = out[key];
        if (def.type === "group") out[key] = normalize(def.fields, v);
        else if (def.type === "list") out[key] = Array.isArray(v) ? v.map((item) => normalize(def.fields, item)) : [];
        else if (v === undefined) out[key] = emptyValue(def);
    }
    return out;
}

export const pathKey = (lang, path) => [lang, ...path].join(".");
