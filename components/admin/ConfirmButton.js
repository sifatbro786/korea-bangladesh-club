"use client";

import { buttonClass } from "./ui";

/** Submit button that asks first (for destructive row actions inside plain server-action forms). */
export default function ConfirmButton({ message, variant = "ghost", className = "", children, ...props }) {
    return (
        <button
            type="submit"
            className={buttonClass(variant, className)}
            onClick={(e) => {
                if (!confirm(message)) e.preventDefault();
            }}
            {...props}
        >
            {children}
        </button>
    );
}
