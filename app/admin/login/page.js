import Image from "next/image";
import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/LoginForm";
import { getCurrentUser } from "@/lib/server/auth/dal";
import { safeAdminPath } from "@/lib/server/auth/paths";

// Reads the session cookie per request: admin navigations block on the server by design
// (silences Next 16.4's dev-only instant-navigation check — HANDOVER decision 72).
export const instant = false;

export const metadata = { title: "Sign in" };

/**
 * Already signed in (verified against the DB, not just the JWT) → straight to the panel.
 * Doing this here instead of in the proxy avoids a redirect loop when a still-valid JWT
 * belongs to a revoked session.
 */
export default async function LoginPage({ searchParams }) {
    const { next, reason } = await searchParams;
    const target = safeAdminPath(next);
    if (await getCurrentUser()) redirect(target);

    return (
        <main className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-on-primary lg:flex">
                <div className="flex items-center gap-3">
                    <Image src="/images/brand/logo.png" alt="" width={44} height={44} className="rounded-full" />
                    <span className="text-[13px] tracking-wide text-on-primary/80">Korea Bangladesh Business &amp; Cultural Club</span>
                </div>

                <div>
                    <p className="font-display text-[40px] leading-[1.1] font-light">
                        The club&rsquo;s
                        <br />
                        back office.
                    </p>
                    <p className="mt-4 max-w-sm text-on-primary/70">
                        Pages, events, news, members and the people who keep them up to date — in one place.
                    </p>
                </div>

                <p className="text-[13px] text-on-primary/55">Rupayan Millennium Square · Uttar Badda, Dhaka</p>

                {/* hairline changhoji lattice, decorative */}
                <svg aria-hidden="true" className="pointer-events-none absolute -right-24 -bottom-24 size-[420px] text-on-primary/[0.07]" viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="0.5">
                    <rect x="10" y="10" width="100" height="100" />
                    <path d="M10 43.3h100M10 76.6h100M43.3 10v100M76.6 10v100M26.6 10v33.3M93.3 76.6V110M10 26.6h33.3M76.6 93.3H110" />
                </svg>
            </aside>

            <section className="flex items-center justify-center px-6 py-16">
                <div className="w-full max-w-[380px]">
                    <div className="mb-10 flex items-center gap-3 lg:hidden">
                        <Image src="/images/brand/logo.png" alt="" width={36} height={36} className="rounded-full" />
                        <span className="text-[13px] text-ink-2">KBBCC Admin</span>
                    </div>
                    <h1 className="font-display text-[30px] leading-tight text-ink">Sign in</h1>
                    <p className="mt-1.5 mb-8 text-ink-2">Use the email address your account was created with.</p>

                    <LoginForm next={target} notice={reason === "expired" ? "Your session ended. Please sign in again." : null} />

                    <p className="mt-8 text-[13px] text-ink-3">
                        Forgot your password? Ask a club administrator to reset it.
                    </p>
                </div>
            </section>
        </main>
    );
}
