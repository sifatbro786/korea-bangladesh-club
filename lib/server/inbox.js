import "server-only";
import mongoose from "mongoose";
import { connectDb } from "./db";
import { SUBMISSION_STATUS, SUBMISSION_TYPES, Submission, expiryFor } from "./models";

/** Admin inbox (Phase 2.4): website form submissions. */

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toAdmin = (s) => ({
    id: String(s._id),
    type: s.type,
    status: s.status,
    locale: s.locale,
    name: s.name,
    email: s.email,
    data: s.data ?? {},
    notes: (s.notes ?? []).map((n) => ({ id: String(n._id), text: n.text, by: n.by?.name ?? null, at: n.at?.toISOString() ?? null })),
    mail: { sentAt: s.mail?.sentAt?.toISOString() ?? null, error: s.mail?.error ?? null },
    handledBy: s.handledBy?.name ?? null,
    expireAt: s.expireAt?.toISOString() ?? null,
    createdAt: s.createdAt?.toISOString() ?? null,
    updatedAt: s.updatedAt?.toISOString() ?? null,
});

function buildQuery({ type, status, q } = {}) {
    const query = {};
    if (SUBMISSION_TYPES.includes(type)) query.type = type;
    if (SUBMISSION_STATUS.includes(status)) query.status = status;
    else query.status = { $ne: "spam" }; // spam only when asked for
    const term = q?.trim().slice(0, 80);
    if (term) {
        const rx = new RegExp(escapeRegex(term), "i");
        query.$or = [{ name: rx }, { email: rx }, { "data.company": rx }, { "data.message": rx }];
    }
    return query;
}

export async function listSubmissions({ type, status, q, page = 1, perPage = 30 } = {}) {
    await connectDb();
    const query = buildQuery({ type, status, q });
    const total = await Submission.countDocuments(query);
    const pages = Math.max(1, Math.ceil(total / perPage));
    const current = Math.min(Math.max(1, page), pages);
    const rows = await Submission.find(query, { notes: 0 })
        .sort({ createdAt: -1 })
        .skip((current - 1) * perPage)
        .limit(perPage)
        .lean();
    return { items: rows.map(toAdmin), total, page: current, pages };
}

/** { new: n, … } per status, plus total unread ("new"). */
export async function submissionCounts() {
    await connectDb();
    const rows = await Submission.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]);
    return Object.fromEntries(rows.map((r) => [r._id, r.n]));
}

export async function getSubmission(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    await connectDb();
    const row = await Submission.findById(id).lean();
    return row ? toAdmin(row) : null;
}

/** Status change also resets the retention clock (expiryFor). */
export async function setSubmissionStatus(id, status, user) {
    if (!mongoose.isValidObjectId(id) || !SUBMISSION_STATUS.includes(status)) return null;
    await connectDb();
    const current = await Submission.findById(id, { type: 1, status: 1 }).lean();
    if (!current) return null;
    await Submission.updateOne({ _id: id }, { $set: { status, expireAt: expiryFor(current.type, status), handledBy: { id: user.id, name: user.name } } });
    return { before: current.status, after: status };
}

export async function addSubmissionNote(id, text, user) {
    if (!mongoose.isValidObjectId(id)) return false;
    await connectDb();
    const res = await Submission.updateOne({ _id: id }, { $push: { notes: { text, by: { id: user.id, name: user.name }, at: new Date() } } });
    return res.matchedCount > 0;
}

export async function deleteSubmission(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    await connectDb();
    const row = await Submission.findByIdAndDelete(id).lean();
    return row ? toAdmin(row) : null;
}

// ── CSV ─────────────────────────────────────────────────────────────────────────

const CSV_COLUMNS = [
    ["createdAt", "Received (UTC)"],
    ["type", "Form"],
    ["status", "Status"],
    ["name", "Name"],
    ["email", "Email"],
    ["data.phone", "Phone"],
    ["data.company", "Company"],
    ["data.designation", "Designation"],
    ["data.nationality", "Nationality"],
    ["data.category", "Category"],
    ["data.nominator", "Nominating member"],
    ["data.subject", "Subject"],
    ["data.message", "Message"],
    ["locale", "Language"],
];

/** RFC 4180 + spreadsheet formula-injection guard (cells starting with = + - @ are prefixed with '). */
function cell(value) {
    let s = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const pick = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);

/** Whole filtered set as CSV text (BOM so Excel opens UTF-8 / Korean correctly). */
export async function exportSubmissionsCsv(filter) {
    await connectDb();
    const rows = await Submission.find(buildQuery(filter), { notes: 0 }).sort({ createdAt: -1 }).limit(10_000).lean();
    const lines = [CSV_COLUMNS.map(([, h]) => cell(h)).join(",")];
    for (const r of rows) {
        const flat = { ...r, createdAt: r.createdAt?.toISOString().replace("T", " ").slice(0, 19) };
        lines.push(CSV_COLUMNS.map(([path]) => cell(pick(flat, path))).join(","));
    }
    return { csv: `﻿${lines.join("\r\n")}\r\n`, count: rows.length };
}
