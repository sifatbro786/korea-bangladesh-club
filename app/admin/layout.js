import { Suspense } from "react";
import { fontVariables } from "../font-config";
import "./admin.css";

/**
 * Root layout for the admin console (separate from app/[locale]: no loader, no Lenis,
 * no site CSS). Every admin page reads the session cookie at request time, so the whole
 * tree streams inside one Suspense boundary (required under cacheComponents).
 */
export const metadata = {
    metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
    title: { default: "KBBCC Admin", template: "%s · KBBCC Admin" },
    robots: { index: false, follow: false, nocache: true },
};

export const viewport = { themeColor: "#f5f5f2" };

export default function AdminRootLayout({ children }) {
    return (
        <html lang="en" className={fontVariables}>
            <body className="min-h-dvh" suppressHydrationWarning>
                <Suspense fallback={null}>{children}</Suspense>
            </body>
        </html>
    );
}
