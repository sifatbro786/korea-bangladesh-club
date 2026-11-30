"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** @param {{ groups: { label: string, items: { href: string, label: string, exact?: boolean, phase?: string }[] }[] }} props */
export default function SidebarNav({ groups }) {
    const pathname = usePathname();
    const isActive = (item) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

    return (
        <nav aria-label="Admin" className="space-y-6">
            {groups.map((group) => (
                <div key={group.label}>
                    <p className="mb-1.5 px-3 text-[12px] font-medium text-ink-3">{group.label}</p>
                    <ul className="space-y-0.5">
                        {group.items.map((item) =>
                            item.phase ? (
                                <li key={item.href}>
                                    <span className="flex h-9 items-center justify-between rounded-md px-3 text-[14px] text-ink-3/80" title={`Arrives in Phase ${item.phase}`}>
                                        {item.label}
                                        <span className="text-[11px] tabular-nums text-ink-3/70">{item.phase}</span>
                                    </span>
                                </li>
                            ) : (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        aria-current={isActive(item) ? "page" : undefined}
                                        className="relative flex h-9 items-center rounded-md px-3 text-[14px] text-ink-2 transition-colors hover:bg-sunken hover:text-ink aria-[current=page]:bg-sunken aria-[current=page]:font-medium aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-2 aria-[current=page]:before:left-0 aria-[current=page]:before:w-0.5 aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-primary"
                                    >
                                        {item.label}
                                    </Link>
                                </li>
                            ),
                        )}
                    </ul>
                </div>
            ))}
        </nav>
    );
}
