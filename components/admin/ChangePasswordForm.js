"use client";

import { useActionState } from "react";
import { changePasswordAction } from "@/app/admin/(panel)/account/actions";
import { Alert, Button, TextField } from "./ui";

export default function ChangePasswordForm() {
    const [state, formAction, pending] = useActionState(changePasswordAction, null);
    const errors = state?.fieldErrors ?? {};

    return (
        <form action={formAction} className="max-w-md space-y-5" noValidate>
            {state?.error ? <Alert>{state.error}</Alert> : null}
            {state?.ok ? <Alert tone="success">{state.message}</Alert> : null}

            <TextField label="Current password" name="current" type="password" autoComplete="current-password" required error={errors.current} />
            <TextField
                label="New password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                hint="At least 12 characters. A short sentence works well."
                error={errors.password}
            />
            <TextField label="Repeat new password" name="confirm" type="password" autoComplete="new-password" required error={errors.confirm} />

            <Button type="submit" disabled={pending} aria-busy={pending}>
                {pending ? "Saving…" : "Change password"}
            </Button>
        </form>
    );
}
