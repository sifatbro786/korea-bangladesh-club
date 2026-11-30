"use client";

import Link from "next/link";
import { useActionState } from "react";
import { accessAction, createUserAction, resetPasswordAction, sessionAction } from "@/app/admin/(panel)/users/actions";
import { Alert, Button, TextField } from "./ui";

const SELECT = "block h-10 w-full rounded-md border border-line bg-panel px-3 text-[15px] focus:border-primary focus:outline-none";

/** The temporary password is shown once; it is never stored in plain text or emailed. */
function OneTimePassword({ password, email }) {
    return (
        <div className="rounded-md border border-warning/30 bg-warning-soft px-4 py-3 text-[14px] text-ink">
            <p className="font-medium">Temporary password{email ? ` for ${email}` : ""}:</p>
            <p className="mt-2 font-mono text-[17px] tracking-wide select-all">{password}</p>
            <p className="mt-2 text-[13px] text-ink-2">Copy it now — it won&rsquo;t be shown again. Share it privately; they must choose their own password at first sign-in.</p>
        </div>
    );
}

export function NewUserForm({ roles }) {
    const [state, action, pending] = useActionState(createUserAction, {});
    const fe = state.fieldErrors ?? {};
    if (state.ok) {
        return (
            <div className="space-y-4">
                <OneTimePassword password={state.password} email={state.email} />
                <Link href={`/admin/users/${state.userId}`} className="text-[14px] font-medium text-primary hover:underline">
                    Open the account →
                </Link>
            </div>
        );
    }
    return (
        <form action={action} className="max-w-md space-y-5">
            <TextField label="Name" name="name" required maxLength={120} error={fe.name} />
            <TextField label="Email" name="email" type="email" required maxLength={254} error={fe.email} />
            <div>
                <label htmlFor="role" className="mb-1.5 block text-sm font-medium text-ink">
                    Role
                </label>
                <select id="role" name="role" defaultValue="editor" className={SELECT}>
                    {roles.map((r) => (
                        <option key={r.value} value={r.value}>
                            {r.label} — {r.hint}
                        </option>
                    ))}
                </select>
            </div>
            {state.error ? <Alert>{state.error}</Alert> : null}
            <Button type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create account"}
            </Button>
        </form>
    );
}

export function AccessForm({ user, roles, disabled }) {
    const [state, action, pending] = useActionState(accessAction, {});
    return (
        <form action={action} className="space-y-4">
            <input type="hidden" name="id" value={user.id} />
            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor="access-role" className="mb-1.5 block text-sm font-medium text-ink">
                        Role
                    </label>
                    <select id="access-role" name="role" defaultValue={user.role} disabled={disabled} className={SELECT}>
                        {roles.map((r) => (
                            <option key={r.value} value={r.value}>
                                {r.label}
                            </option>
                        ))}
                    </select>
                </div>
                <div>
                    <label htmlFor="access-status" className="mb-1.5 block text-sm font-medium text-ink">
                        Status
                    </label>
                    <select id="access-status" name="status" defaultValue={user.status} disabled={disabled} className={SELECT}>
                        <option value="active">Active</option>
                        <option value="disabled">Disabled — can&apos;t sign in</option>
                    </select>
                </div>
            </div>
            {state.error ? <Alert>{state.error}</Alert> : null}
            {state.ok ? <Alert tone="success">{state.message}</Alert> : null}
            <Button type="submit" variant="secondary" disabled={pending || disabled}>
                {pending ? "Saving…" : "Save access"}
            </Button>
        </form>
    );
}

export function ResetPasswordForm({ userId, disabled }) {
    const [state, action, pending] = useActionState(resetPasswordAction, {});
    if (state.ok) return <OneTimePassword password={state.password} />;
    return (
        <form action={action} className="space-y-3">
            <input type="hidden" name="id" value={userId} />
            <p className="text-[14px] text-ink-2">Creates a new temporary password and signs the user out everywhere.</p>
            {state.error ? <Alert>{state.error}</Alert> : null}
            <Button
                type="submit"
                variant="secondary"
                disabled={pending || disabled}
                onClick={(e) => {
                    if (!confirm("Reset this user's password and sign them out everywhere?")) e.preventDefault();
                }}
            >
                {pending ? "Resetting…" : "Reset password"}
            </Button>
        </form>
    );
}

export function SessionButton({ userId, sessionId, label, disabled }) {
    const [state, action, pending] = useActionState(sessionAction, {});
    return (
        <form action={action} className="inline-flex items-center gap-2">
            <input type="hidden" name="userId" value={userId} />
            {sessionId ? <input type="hidden" name="session" value={sessionId} /> : null}
            {state.error ? <span className="text-[13px] text-danger">{state.error}</span> : null}
            {state.ok ? <span className="text-[13px] text-success">{state.message}</span> : null}
            <Button type="submit" variant="ghost" className="h-8 px-2.5 text-[13px]" disabled={pending || disabled}>
                {label}
            </Button>
        </form>
    );
}
