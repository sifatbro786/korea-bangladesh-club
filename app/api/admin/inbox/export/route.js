import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { getCurrentUser } from "@/lib/server/auth/dal";
import { can } from "@/lib/server/auth/roles";
import { exportSubmissionsCsv } from "@/lib/server/inbox";
import { metaFromHeaders } from "@/lib/server/request-meta";

/**
 * GET /api/admin/inbox/export?type=&status=&q= — CSV of the filtered inbox (admins only:
 * it is a bulk export of personal data, so every export is audited).
 */
export async function GET(request) {
    const user = await getCurrentUser();
    if (!user || user.mustChangePassword || !can(user.role, "inbox.manage")) {
        return NextResponse.json({ error: "forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    const sp = request.nextUrl.searchParams;
    const filter = { type: sp.get("type") ?? undefined, status: sp.get("status") ?? undefined, q: sp.get("q") ?? undefined };
    const { csv, count } = await exportSubmissionsCsv(filter);
    await audit({ action: "inbox.export", actor: user, meta: { ...filter, count }, ...metaFromHeaders(request.headers) });

    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="kbbcc-inbox-${stamp}.csv"`,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
