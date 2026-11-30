import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { loadDocument } from "./content-store";
import { connectDb } from "./db";
import { getEnv } from "./env";
import { inboxRecipients, mailConfigured, sendMail } from "./mail";
import { Submission, expiryFor } from "./models";
import { consumeRateLimit } from "./rate-limit";
import { getRequestMeta } from "./request-meta";

/**
 * Public form handling (Phase 2.4): membership applications + contact messages.
 *   honeypot → silently "accepted" (bots learn nothing) · zod (same rules as the client) ·
 *   rate limit per IP (5 / hour / form) and per email (3 / hour) · MongoDB inbox ·
 *   email to the secretariat AFTER the response (after()), result recorded on the submission.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[0-9\s-]{7,20}$/;
const str = (max) => z.string().trim().max(max);

const SCHEMAS = {
    membership: (categories) =>
        z.object({
            fullName: str(100).min(2, "fullName"),
            company: str(120).optional().default(""),
            designation: str(80).optional().default(""),
            email: str(160).regex(EMAIL, "email"),
            phone: str(20).regex(PHONE, "phone"),
            nationality: z.enum(["bangladeshi", "korean", "other"], { error: "nationality" }),
            category: z.enum(categories.length ? categories : ["_"], { error: "category" }),
            nominator: str(100).optional().default(""),
            message: z.string().max(1000, "message").optional().default(""),
            consent: z.literal("on", { error: "consent" }),
        }),
    contact: (subjects) =>
        z.object({
            fullName: str(100).min(2, "fullName"),
            email: str(160).regex(EMAIL, "email"),
            phone: str(20).refine((v) => !v || PHONE.test(v), "phone").optional().default(""),
            subject: z.enum(subjects.length ? subjects : ["_"], { error: "subject" }),
            message: z.string().trim().min(10, "messageShort").max(2000, "messageLong"),
            consent: z.literal("on", { error: "consent" }),
        }),
};

const FIELDS = {
    membership: ["fullName", "company", "designation", "email", "phone", "nationality", "category", "nominator", "message", "consent"],
    contact: ["fullName", "email", "phone", "subject", "message", "consent"],
};

const LABELS = {
    fullName: "Name",
    company: "Company",
    designation: "Designation",
    email: "Email",
    phone: "Phone",
    nationality: "Nationality",
    category: "Category",
    nominator: "Nominating member",
    subject: "Subject",
    message: "Message",
};

async function allowedValues(type) {
    if (type === "membership") {
        const doc = await loadDocument("membership");
        return (doc.en?.tiers?.items ?? []).map((t) => t.key).filter(Boolean);
    }
    const doc = await loadDocument("contact");
    return (doc.en?.subjects ?? []).map((s) => s.value).filter(Boolean);
}

const hashIp = (ip) => createHash("sha256").update(`${ip}|${getEnv().AUTH_JWT_SECRET}`).digest("hex").slice(0, 32);

function notificationText(type, data, id) {
    const lines = Object.entries(LABELS)
        .filter(([k]) => data[k])
        .map(([k, label]) => `${label}: ${k === "message" ? `\n${data[k]}\n` : data[k]}`);
    const link = `${getEnv().SITE_URL}/admin/inbox/${id}`;
    return [
        type === "membership" ? "A new membership application arrived through the website." : "A new message arrived through the website contact form.",
        "",
        ...lines,
        "",
        `Open it in the admin inbox: ${link}`,
        "Reply to this email to answer the sender directly.",
    ].join("\n");
}

/**
 * @param {"membership" | "contact"} type
 * @param {FormData} formData
 * @returns {Promise<{ ok: true } | { ok: false, error: "invalid" | "rate" | "server", fields?: Record<string, string> }>}
 *   `fields`: field → error KEY (the client maps keys to its translated messages)
 */
export async function submitForm(type, formData) {
    // Honeypot: pretend success so bots don't adapt.
    if (String(formData.get("website") ?? "").trim()) return { ok: true };

    const input = Object.fromEntries(FIELDS[type].map((k) => [k, formData.get(k) === null ? undefined : String(formData.get(k))]));
    const locale = formData.get("locale") === "ko" ? "ko" : "en";

    let allowed;
    try {
        allowed = await allowedValues(type);
    } catch {
        allowed = [];
    }
    const parsed = SCHEMAS[type](allowed).safeParse(input);
    if (!parsed.success) {
        const fields = {};
        for (const issue of parsed.error.issues) fields[issue.path[0]] ??= issue.message;
        return { ok: false, error: "invalid", fields };
    }
    const { consent: _consent, ...data } = parsed.data;

    try {
        const meta = await getRequestMeta();
        const [byIp, byEmail] = await Promise.all([
            consumeRateLimit(`form:${type}:ip:${meta.ip}`, { limit: 5, windowMs: 3_600_000 }),
            consumeRateLimit(`form:${type}:email:${data.email.toLowerCase()}`, { limit: 3, windowMs: 3_600_000 }),
        ]);
        if (!byIp.ok || !byEmail.ok) return { ok: false, error: "rate" };

        await connectDb();
        const doc = await Submission.create({
            type,
            locale,
            data,
            email: data.email,
            name: data.fullName,
            ipHash: hashIp(meta.ip),
            userAgent: meta.userAgent,
            expireAt: expiryFor(type, "new"),
        });

        if (mailConfigured()) {
            const id = String(doc._id);
            const subject = type === "membership" ? `Membership application — ${data.fullName}` : `Website enquiry (${data.subject}) — ${data.fullName}`;
            after(async () => {
                const res = await sendMail({ to: inboxRecipients(), subject, text: notificationText(type, data, id), replyTo: data.email });
                await Submission.updateOne({ _id: id }, { $set: res.ok ? { "mail.sentAt": new Date() } : { "mail.error": res.error } });
            });
        }
        return { ok: true };
    } catch (error) {
        console.error(`[forms] ${type} submission failed`, error);
        return { ok: false, error: "server" };
    }
}
