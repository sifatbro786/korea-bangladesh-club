import AdminShell from "@/components/admin/AdminShell";
import { requireUser } from "@/lib/server/auth/dal";
import { getEnv } from "@/lib/server/env";

/**
 * Every page in (panel) needs a signed-in user. The layout only renders the chrome;
 * each page still calls requireUser()/requirePermission() itself (layouts don't re-run on
 * client navigation, so they must never be the only auth check).
 */
export default async function PanelLayout({ children }) {
    const user = await requireUser({ allowPasswordChange: true });
    // Refresh ~2 minutes before the access token expires.
    const keepAliveMs = Math.max(60_000, (getEnv().AUTH_ACCESS_TOKEN_TTL_MINUTES - 2) * 60_000);

    return (
        <AdminShell user={user} keepAliveMs={keepAliveMs}>
            {children}
        </AdminShell>
    );
}
