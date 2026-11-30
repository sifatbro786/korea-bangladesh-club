/**
 * Admin sidebar. `permission` hides items the role can't use (cosmetic — pages enforce it).
 * `phase` marks modules not built yet: shown greyed out so the roadmap is visible.
 */
export const ADMIN_NAV = [
    {
        label: "Overview",
        items: [{ href: "/admin", label: "Dashboard", permission: "dashboard.view", exact: true }],
    },
    {
        label: "Website",
        items: [
            { href: "/admin/pages", label: "Pages", permission: "content.read", phase: "2.3" },
            { href: "/admin/navigation", label: "Navigation", permission: "content.read", phase: "2.3" },
            { href: "/admin/media", label: "Media library", permission: "media.read", phase: "2.2" },
            { href: "/admin/seo", label: "SEO", permission: "seo.manage", phase: "2.5" },
        ],
    },
    {
        label: "Club",
        items: [
            { href: "/admin/events", label: "Events", permission: "content.read", phase: "2.4" },
            { href: "/admin/news", label: "News & notices", permission: "content.read", phase: "2.4" },
            { href: "/admin/members", label: "Members", permission: "content.read", phase: "2.4" },
            { href: "/admin/inbox", label: "Inbox", permission: "inbox.read", phase: "2.4" },
        ],
    },
    {
        label: "System",
        items: [
            { href: "/admin/users", label: "Users", permission: "users.read", phase: "2.5" },
            { href: "/admin/audit", label: "Audit log", permission: "audit.read", phase: "2.5" },
            { href: "/admin/settings", label: "Settings", permission: "settings.manage", phase: "2.5" },
            { href: "/admin/account", label: "My account", permission: "dashboard.view" },
        ],
    },
];
