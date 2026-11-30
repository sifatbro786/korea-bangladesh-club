import ChangePasswordForm from "@/components/admin/ChangePasswordForm";
import { Alert, Badge, PageHeader, Panel } from "@/components/admin/ui";
import { requireUser } from "@/lib/server/auth/dal";
import { ROLE_LABELS } from "@/lib/server/auth/roles";

// Reads the session cookie per request: admin navigations block on the server by design
// (silences Next 16.4's dev-only instant-navigation check — HANDOVER decision 72).
export const instant = false;

export const metadata = { title: "My account" };

export default async function AccountPage() {
    const user = await requireUser({ allowPasswordChange: true });

    return (
        <>
            <PageHeader title="My account" description="Your profile and sign-in details." />

            {user.mustChangePassword ? (
                <Alert tone="warning" className="mb-6">
                    Your account was set up with a temporary password. Choose your own to continue.
                </Alert>
            ) : null}

            <div className="space-y-6">
                <Panel title="Profile">
                    <dl className="grid gap-x-8 gap-y-3 px-5 py-4 text-[14px] sm:grid-cols-[140px_1fr]">
                        <dt className="text-ink-3">Name</dt>
                        <dd className="text-ink">{user.name}</dd>
                        <dt className="text-ink-3">Email</dt>
                        <dd className="text-ink">{user.email}</dd>
                        <dt className="text-ink-3">Role</dt>
                        <dd>
                            <Badge tone="primary">{ROLE_LABELS[user.role]}</Badge>
                        </dd>
                    </dl>
                </Panel>

                <Panel title="Password" description="Changing it signs you out on every other device.">
                    <div className="px-5 py-5">
                        <ChangePasswordForm />
                    </div>
                </Panel>
            </div>
        </>
    );
}
