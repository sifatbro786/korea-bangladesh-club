import SettingsForm from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/admin/ui";
import { requirePermission } from "@/lib/server/auth/dal";
import { inboxRecipients, mailConfigured } from "@/lib/server/mail";
import { readSystemSettings } from "@/lib/server/system-settings";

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
