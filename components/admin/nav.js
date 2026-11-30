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
            { href: "/admin/pages", label: "Pages & settings", permission: "content.read" },
            { href: "/admin/media", label: "Media library", permission: "media.read" },
        ],
    },
    {
        label: "Club",
        items: [
            { href: "/admin/collections/events", label: "Events", permission: "content.read" },
            { href: "/admin/collections/posts", label: "News & notices", permission: "content.read" },
            { href: "/admin/collections/companies", label: "Member companies", permission: "content.read" },
            { href: "/admin/pages/members", label: "Members page", permission: "content.read" },
            { href: "/admin/inbox", label: "Inbox", permission: "inbox.read" },
        ],
    },
    {
        label: "System",
        items: [
            { href: "/admin/users", label: "Users", permission: "users.read" },
            { href: "/admin/audit", label: "Audit log", permission: "audit.read" },
            { href: "/admin/settings", label: "Settings", permission: "settings.manage" },
            { href: "/admin/account", label: "My account", permission: "dashboard.view" },
        ],
    },
];
