import Image from "next/image";
import Link from "next/link";
import { logoutAction } from "@/app/admin/(panel)/actions";
import { ROLE_LABELS, can } from "@/lib/server/auth/roles";
import { ADMIN_NAV } from "./nav";
import SessionKeepAlive from "./SessionKeepAlive";
import SidebarNav from "./SidebarNav";
import { Badge, buttonClass } from "./ui";

/**
 * Panel chrome: sidebar (filtered by role) + top bar (user, sign out) + content column.
 * @param {{ user: import("@/lib/server/auth/dal").AdminUser, keepAliveMs: number, children: React.ReactNode }} props
 */
export default function AdminShell({ user, keepAliveMs, children }) {
    const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(user.role, i.permission)) })).filter((g) => g.items.length);
    const initials = user.name
        .split(/\s+/)
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

    return (
        <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
            <a href="#admin-main" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-panel focus:px-3 focus:py-2">
                Skip to content
            </a>

            <aside className="border-b border-line bg-panel lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-b-0">
                <div className="flex h-16 items-center gap-3 border-b border-line px-5">
                    <Image src="/images/brand/logo.png" alt="" width={60} height={30} className="h-[30px] w-auto" />
                    <div className="leading-tight">
                        <p className="text-[14px] font-semibold text-ink">KBBCC</p>
                        <p className="text-[12px] text-ink-3">Admin console</p>
                    </div>
                </div>
                <details className="group lg:hidden">
                    <summary className="flex h-11 list-none items-center px-5 text-sm text-ink-2 [&::-webkit-details-marker]:hidden">
                        <span className="group-open:hidden">Menu</span>
                        <span className="hidden group-open:inline">Close menu</span>
                    </summary>
                    <div className="px-2 pb-4">
                        <SidebarNav groups={groups} />
                    </div>
                </details>
                <div className="hidden px-2 py-5 lg:block">
                    <SidebarNav groups={groups} />
                </div>
            </aside>

            <div className="flex min-w-0 flex-col">
                <header className="flex h-16 items-center justify-end gap-4 border-b border-line bg-canvas/90 px-6 backdrop-blur-sm lg:sticky lg:top-0 lg:z-10">
                    <Link href="/" target="_blank" rel="noopener" className="mr-auto text-[13px] text-ink-3 hover:text-ink">
                        View website ↗
                    </Link>
                    <Link href="/admin/account" className="flex items-center gap-2.5 rounded-md px-2 py-1 hover:bg-sunken">
                        <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-primary text-[12px] font-semibold text-on-primary">
                            {initials}
                        </span>
                        <span className="hidden text-left leading-tight sm:block">
                            <span className="block text-[13px] font-medium text-ink">{user.name}</span>
                            <span className="block text-[12px] text-ink-3">{ROLE_LABELS[user.role]}</span>
                        </span>
                    </Link>
                    <form action={logoutAction}>
                        <button type="submit" className={buttonClass("secondary", "h-9 px-3")}>
                            Sign out
                        </button>
                    </form>
                </header>

                {user.mustChangePassword ? (
                    <div className="border-b border-warning/25 bg-warning-soft px-6 py-2.5 text-sm text-warning">
                        Set your own password before using the console. <Badge tone="warning">Required</Badge>
                    </div>
                ) : null}

                <main id="admin-main" className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
                    {children}
                </main>
            </div>

            <SessionKeepAlive intervalMs={keepAliveMs} />
        </div>
    );
}
