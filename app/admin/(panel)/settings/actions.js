"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/server/audit";
import { authorizeAction } from "@/lib/server/auth/dal";
import { isSafeHref } from "@/lib/server/content-validation";
import { mailConfigured, sendMail } from "@/lib/server/mail";
import { normalizePath, saveSystemSettings } from "@/lib/server/system-settings";

const FROM = /^\/[A-Za-z0-9\-._~/%]*$/;

const schema = z
    .object({
        maintenanceEnabled: z.boolean(),
        maintenanceMessage: z.string().trim().max(500),
        maintenanceMessageKo: z.string().trim().max(500),
        noindex: z.boolean(),
        redirects: z
            .array(
                z.object({
                    from: z.string().trim().regex(FROM, "Start with / and use a path only (no domain, no ?query, no file extension)."),
                    to: z.string().trim().refine(isSafeHref, "A site path like /about or a full https:// link."),
                    permanent: z.boolean(),
                }),
            )
            .max(200, "At most 200 redirects."),
    })
    .superRefine((v, ctx) => {
        const seen = new Set();
        v.redirects.forEach((r, i) => {
            const from = normalizePath(r.from);
            if (from.includes(".")) ctx.addIssue({ code: "custom", path: ["redirects", i, "from"], message: "Paths with a dot (.html, .php) never reach the app — add those in nginx." });
            if (from === "/" || from.startsWith("/admin") || from.startsWith("/api")) ctx.addIssue({ code: "custom", path: ["redirects", i, "from"], message: "This path can't be redirected." });
            if (seen.has(from)) ctx.addIssue({ code: "custom", path: ["redirects", i, "from"], message: "Already redirected above." });
            if (normalizePath(r.to) === from) ctx.addIssue({ code: "custom", path: ["redirects", i, "to"], message: "Redirects to itself." });
            seen.add(from);
        });
    });

/** @returns {Promise<{ ok?: true, message?: string, error?: string, fieldErrors?: Record<string, string> }>} */
export async function saveSettingsAction(_prev, formData) {
    const user = await authorizeAction("settings.manage");
    if (!user || user.mustChangePassword) return { error: "Only a super admin can change settings." };
    let input;
    try {
        input = JSON.parse(String(formData.get("payload") ?? "{}"));
    } catch {
        return { error: "The form data was damaged. Reload and try again." };
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
        const fieldErrors = {};
        for (const i of parsed.error.issues) fieldErrors[i.path.join(".")] ??= i.message;
        return { error: "Fix the highlighted fields.", fieldErrors };
    }
    const v = parsed.data;
    const after = {
        maintenance: { enabled: v.maintenanceEnabled, message: v.maintenanceMessage, messageKo: v.maintenanceMessageKo },
        noindex: v.noindex,
        redirects: v.redirects.map((r) => ({ from: normalizePath(r.from), to: r.to, permanent: r.permanent })),
    };
    const before = await saveSystemSettings(after, user);
    await audit({ action: "settings.update", actor: user, target: { type: "settings", id: "system" }, changes: { before: { maintenance: before.maintenance, noindex: before.noindex, redirects: before.redirects }, after } });
    refresh();
    return { ok: true, message: "Saved. Every server process picks it up within 30 seconds.", at: Date.now() };
}

/** Send a test email to the signed-in super admin. */
export async function testEmailAction() {
    const user = await authorizeAction("settings.manage");
    if (!user || user.mustChangePassword) return { error: "Only a super admin can send test emails." };
    if (!mailConfigured()) return { error: "SMTP isn't configured — set SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_INBOX_TO." };
    const res = await sendMail({
        to: user.email,
        subject: "KBBCC — test email",
        text: `This is a test email from the KBBCC admin console.\n\nIf you can read it, form notifications will reach the secretariat.\n\nSent by ${user.name} at ${new Date().toISOString()}.`,
    });
    await audit({ action: "mail.test", status: res.ok ? "success" : "failure", actor: user, meta: res.ok ? { to: user.email } : { reason: res.error } });
    return res.ok ? { ok: true, message: `Sent to ${user.email}. Check the inbox (and spam folder).` } : { error: `Sending failed: ${res.error}` };
}
