import SettingsForm from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/admin/ui";
import { requirePermission } from "@/lib/server/auth/dal";
import { inboxRecipients, mailConfigured } from "@/lib/server/mail";
import { readSystemSettings } from "@/lib/server/system-settings";

// Reads the session cookie per request: admin navigations block on the server by design
// (silences Next 16.4's dev-only instant-navigation check — HANDOVER decision 72).
export const instant = false;

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
    await requirePermission("settings.manage");
    const settings = await readSystemSettings();
    return (
        <>
            <PageHeader
                title="Settings"
                description="Site-wide switches. Club name, address, phone, email and social links are in Pages & settings → Site settings."
            />
            <SettingsForm initial={settings} mail={{ configured: mailConfigured(), to: inboxRecipients().join(", ") }} />
        </>
    );
}
