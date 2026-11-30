import "server-only";
import nodemailer from "nodemailer";
import { getEnv } from "./env";

/**
 * Outgoing email (Phase 2.4) — form notifications to the secretariat + the admin "test email".
 * One pooled SMTP transport per process. Plain-text mails only: nothing a visitor types is
 * ever rendered as HTML, and header values are stripped of line breaks (header injection).
 */

const cache = (globalThis.__kbbccMail ??= { transport: null });

const oneLine = (v) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 300);

function transport() {
    if (cache.transport) return cache.transport;
    const env = getEnv();
    if (!env.SMTP_HOST) return null;
    cache.transport = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE ?? env.SMTP_PORT === 465,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
        pool: true,
        maxConnections: 2,
        connectionTimeout: 10_000,
        socketTimeout: 20_000,
    });
    return cache.transport;
}

export const mailConfigured = () => getEnv().smtpConfigured;

/** Recipients from MAIL_INBOX_TO (comma-separated). */
export const inboxRecipients = () =>
    (getEnv().MAIL_INBOX_TO ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

/**
 * @param {{ to: string | string[], subject: string, text: string, replyTo?: string }} mail
 * @returns {Promise<{ ok: true, id: string } | { ok: false, error: string }>}
 */
export async function sendMail({ to, subject, text, replyTo }) {
    const t = transport();
    if (!t) return { ok: false, error: "SMTP is not configured (SMTP_HOST)." };
    const env = getEnv();
    try {
        const info = await t.sendMail({
            from: env.MAIL_FROM || env.SMTP_USER,
            to,
            subject: oneLine(subject),
            text,
            ...(replyTo ? { replyTo: oneLine(replyTo) } : {}),
        });
        return { ok: true, id: info.messageId };
    } catch (error) {
        console.error("[mail] send failed", error?.message ?? error);
        return { ok: false, error: String(error?.message ?? error).slice(0, 300) };
    }
}
