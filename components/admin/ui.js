/**
 * Small admin UI primitives (server-safe: no hooks). Neutral light theme, tokens in app/admin/admin.css.
 */

const BUTTON = {
    primary: "bg-primary text-on-primary hover:bg-primary-hover",
    secondary: "border border-line-strong bg-panel text-ink hover:bg-sunken",
    ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
    danger: "bg-danger text-on-primary hover:opacity-90",
};

export function buttonClass(variant = "primary", extra = "") {
    return `inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON[variant]} ${extra}`;
}

export function Button({ variant = "primary", className = "", ...props }) {
    return <button className={buttonClass(variant, className)} {...props} />;
}

/**
 * Labelled input with hint + error, wired for screen readers.
 * @param {{ label: string, name: string, error?: string, hint?: string } & React.InputHTMLAttributes<HTMLInputElement>} props
 */
export function TextField({ label, name, error, hint, id = name, className = "", ...input }) {
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
                {label}
            </label>
            <input
                id={id}
                name={name}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                className={`block h-10 w-full rounded-md border bg-panel px-3 text-[15px] text-ink placeholder:text-ink-3 transition-colors hover:border-line-strong focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 ${
                    error ? "border-danger" : "border-line"
                }`}
                {...input}
            />
            {hint && !error ? (
                <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-ink-3">
                    {hint}
                </p>
            ) : null}
            {error ? (
                <p id={`${id}-error`} className="mt-1.5 text-[13px] text-danger">
                    {error}
                </p>
            ) : null}
        </div>
    );
}

/** Inline status message. */
export function Alert({ tone = "danger", children, className = "" }) {
    const tones = {
        danger: "border-danger/25 bg-danger-soft text-danger",
        success: "border-success/25 bg-success-soft text-success",
        warning: "border-warning/25 bg-warning-soft text-warning",
    };
    return (
        <div role={tone === "danger" ? "alert" : "status"} className={`rounded-md border px-3.5 py-2.5 text-sm ${tones[tone]} ${className}`}>
            {children}
        </div>
    );
}

export function Badge({ tone = "neutral", children }) {
    const tones = {
        neutral: "bg-sunken text-ink-2",
        primary: "bg-primary/10 text-primary",
        success: "bg-success-soft text-success",
        danger: "bg-danger-soft text-danger",
        warning: "bg-warning-soft text-warning",
    };
    return <span className={`inline-flex items-center rounded-sm px-1.5 py-0.5 text-[12px] font-medium ${tones[tone]}`}>{children}</span>;
}

/** Card with an optional header row. */
export function Panel({ title, description, action, children, className = "" }) {
    return (
        <section className={`rounded-md border border-line bg-panel ${className}`}>
            {title ? (
                <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                    <div>
                        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
                        {description ? <p className="mt-0.5 text-[13px] text-ink-3">{description}</p> : null}
                    </div>
                    {action}
                </header>
            ) : null}
            {children}
        </section>
    );
}

export function PageHeader({ title, description, actions }) {
    return (
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
                <h1 className="font-display text-[28px] leading-tight font-normal text-ink">{title}</h1>
                {description ? <p className="mt-1.5 max-w-2xl text-ink-2">{description}</p> : null}
            </div>
            {actions}
        </div>
    );
}
