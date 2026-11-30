"use client";

import { useActionState, useState } from "react";
import { loginAction } from "@/app/admin/login/actions";
import { Alert, Button, TextField } from "./ui";

export default function LoginForm({ next, notice }) {
    const [state, formAction, pending] = useActionState(loginAction, null);
    const [showPassword, setShowPassword] = useState(false);

    return (
        <form action={formAction} className="space-y-5" noValidate>
            {state?.error ? <Alert>{state.error}</Alert> : notice ? <Alert tone="warning">{notice}</Alert> : null}

            <input type="hidden" name="next" value={next ?? ""} />

            <TextField
                label="Email"
                name="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                spellCheck={false}
                required
                autoFocus
                defaultValue={state?.email ?? ""}
                key={state?.email ?? "email"}
            />

            <div>
                <div className="mb-1.5 flex items-baseline justify-between">
                    <label htmlFor="password" className="text-sm font-medium text-ink">
                        Password
                    </label>
                    <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="text-[13px] text-ink-3 underline-offset-2 hover:text-ink hover:underline"
                        aria-controls="password"
                        aria-pressed={showPassword}
                    >
                        {showPassword ? "Hide" : "Show"}
                    </button>
                </div>
                <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    className="block h-10 w-full rounded-md border border-line bg-panel px-3 text-[15px] text-ink transition-colors hover:border-line-strong focus:border-primary focus:outline-none"
                />
            </div>

            <Button type="submit" disabled={pending} className="w-full" aria-busy={pending}>
                {pending ? "Signing in…" : "Sign in"}
            </Button>
        </form>
    );
}
