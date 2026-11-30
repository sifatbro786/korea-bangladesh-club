"use server";

import { submitForm } from "@/lib/server/forms";

/** Public Server Actions for the membership + contact forms (client: ApplicationForm, ContactForm). */
export async function submitApplicationAction(formData) {
    return submitForm("membership", formData);
}

export async function submitContactAction(formData) {
    return submitForm("contact", formData);
}
