"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const ENDPOINT = "/api/admin/auth/refresh";

/**
 * Rotates the tokens shortly before the access token expires, so a long editing session
 * never loses work to a Server Action that arrives with an expired token. Runs only while
 * the tab is visible; catches up when the tab comes back. On 401 → login page.
 * @param {{ intervalMs: number }} props
 */
export default function SessionKeepAlive({ intervalMs }) {
    const router = useRouter();

    useEffect(() => {
        let last = Date.now();
        let inFlight = false;

        async function refresh() {
            if (inFlight) return;
            inFlight = true;
            try {
                const res = await fetch(ENDPOINT, { method: "POST", credentials: "same-origin", cache: "no-store" });
                if (res.status === 401) {
                    const next = encodeURIComponent(location.pathname + location.search);
                    router.replace(`/admin/login?reason=expired&next=${next}`);
                    return;
                }
                if (res.ok) last = Date.now();
            } catch {
                // offline — try again on the next tick
            } finally {
                inFlight = false;
            }
        }

        const tick = () => {
            if (document.visibilityState === "visible" && Date.now() - last >= intervalMs) refresh();
        };
        const timer = setInterval(tick, Math.min(60_000, intervalMs));
        document.addEventListener("visibilitychange", tick);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", tick);
        };
    }, [intervalMs, router]);

    return null;
}
