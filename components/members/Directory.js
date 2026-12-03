import ClubImage from "@/components/media/ClubImage";
import Reveal from "@/components/motion/Reveal";
import SplitHeading from "@/components/motion/SplitHeading";
import Arrow from "@/components/ui/Arrow";
import Ornament from "@/components/ui/Ornament";
import SectionLabel from "@/components/ui/SectionLabel";
import { getDictionary } from "@/lib/i18n/server";
import Country from "./Country";

const pad = (n) => String(n).padStart(2, "0");

/** Only real web links reach an href (the admin validates too; this is the belt to its braces). */
const webUrl = (v) => (typeof v === "string" && /^https?:\/\//i.test(v) ? v : null);

/** "+880 1971 600051" → "+8801971600051" for tel: links. */
const telHref = (v) => `tel:${String(v).replace(/[^\d+]/g, "")}`;

const linkClass = "link-line min-w-0 break-words text-heading hover:text-accent";

/**
 * One contact line: small label + the value as a link. Every contact channel is optional
 * (a member may have no LinkedIn, no phone…): a missing value renders nothing at all.
 */
function ContactRow({ label, children }) {
    return (
        <li className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
            <span className="shrink-0 text-label uppercase tracking-label text-muted sm:w-19">{label}</span>
            {children}
        </li>
    );
}

function Contacts({ member, t }) {
    const facebook = webUrl(member.facebook);
    const linkedin = webUrl(member.linkedin);
    if (!member.email && !member.phone && !facebook && !linkedin) return null;

    const external = (href, name) => (
        <a href={href} target="_blank" rel="noopener noreferrer" className="group inline-flex min-w-0 items-baseline gap-2 text-heading hover:text-accent">
            <span className="link-line">{t.common.viewProfile}</span>
            <Arrow direction="out" className="group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            <span className="sr-only">
                {" "}
                — {name} ({t.a11y.newTab})
            </span>
        </a>
    );

    return (
        <ul className="space-y-3 text-sm" aria-label={`${member.name} — contact`}>
            {member.email ? (
                <ContactRow label={t.common.email}>
                    <a href={`mailto:${member.email}`} className={`${linkClass} break-all`}>
                        {member.email}
                    </a>
                </ContactRow>
            ) : null}
            {member.phone ? (
                <ContactRow label={t.common.phone}>
                    <a href={telHref(member.phone)} className={linkClass}>
                        {member.phone}
                    </a>
                </ContactRow>
            ) : null}
            {facebook ? <ContactRow label="Facebook">{external(facebook, "Facebook")}</ContactRow> : null}
            {linkedin ? <ContactRow label="LinkedIn">{external(linkedin, "LinkedIn")}</ContactRow> : null}
        </ul>
    );
}

/**
 * Member directory grouped by membership category (server-rendered, no JS).
 * Desktop: category title + count on the left, members on the right. A member shows an optional
 * portrait, name, company/title, country and any contact links they have (email, phone, Facebook,
 * LinkedIn — each optional).
 */
export default async function Directory({ data }) {
    const t = await getDictionary();

    return (
        <section id="directory" aria-labelledby="directory-title" className="grain relative scroll-mt-16 bg-bg-warm">
            <div className="container-club section-y relative">
                <SectionLabel>{data.label}</SectionLabel>
                <SplitHeading id="directory-title" className="mt-8 max-w-[16ch] text-display-md font-light">
                    {data.title}
                </SplitHeading>

                <div className="mt-16 space-y-16 md:mt-24 md:space-y-20">
                    {data.categories.map((cat) => (
                        <section key={cat.key} aria-labelledby={`dir-${cat.key}`} className="grid gap-8 border-t border-line pt-8 lg:grid-cols-12 lg:gap-8">
                            <div className="flex items-baseline justify-between gap-6 lg:col-span-3 lg:block">
                                <h3 id={`dir-${cat.key}`} className="text-lg font-medium text-heading">
                                    {cat.label}
                                </h3>
                                <p className="text-label uppercase tracking-label text-muted lg:mt-3">
                                    {pad(cat.items.length)} {cat.items.length === 1 ? "member" : "members"}
                                </p>
                            </div>

                            <ul className="lg:col-span-9">
                                {cat.items.map((m, i) => (
                                    <Reveal as="li" key={m.name} delay={i * 40} className="border-b border-line py-8 first:pt-0 md:py-10 md:first:pt-0">
                                        <div className="flex items-start gap-5 sm:gap-8">
                                            {m.image ? (
                                                <div className="aspect-4/5 w-24 shrink-0 overflow-hidden sm:w-32 md:w-36">
                                                    <ClubImage media={m.image} sizes="(min-width: 768px) 144px, 128px" />
                                                </div>
                                            ) : null}

                                            <div className="grid min-w-0 flex-1 gap-x-10 gap-y-6 md:grid-cols-2 md:items-start">
                                                <div className="min-w-0">
                                                    <p className="text-lg font-medium leading-snug text-heading">{m.name}</p>
                                                    {m.org ? <p className="mt-1 text-sm">{m.org}</p> : null}
                                                    <div className="mt-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
                                                        <Country code={m.country} />
                                                        {m.since ? (
                                                            <p className="text-label uppercase tracking-label text-muted">Since {m.since}</p>
                                                        ) : null}
                                                    </div>
                                                </div>
                                                <Contacts member={m} t={t} />
                                            </div>
                                        </div>
                                    </Reveal>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>

                {data.note ? (
                    <div className="mt-16 max-w-md">
                        <Ornament align="start" />
                        <p className="mt-4 text-sm text-muted">{data.note}</p>
                    </div>
                ) : null}
            </div>
        </section>
    );
}
