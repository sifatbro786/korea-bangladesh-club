import Link from "@/components/i18n/LocaleLink";
import ClubImage from "@/components/media/ClubImage";
import Reveal from "@/components/motion/Reveal";
import SetTheTable from "@/components/motion/SetTheTable";
import SplitHeading from "@/components/motion/SplitHeading";
import Arrow from "@/components/ui/Arrow";
import ArrowLink from "@/components/ui/ArrowLink";
import SectionLabel from "@/components/ui/SectionLabel";
import { getDictionary } from "@/lib/i18n/server";

/** Resting angle of each place card, as if set down by hand (deterministic: same on server + client). */
const TILT = [-1.4, 0.9, -0.5, 1.6, -1, 0.4, 1.2, -1.7, 0.6, -0.8, 1.3, -2.2];

/** KBBCC mark on the card's fold, like club stationery. */
function Lozenge({ className = "" }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" className={className}>
            <path d="M6 .75 11.25 6 6 11.25.75 6Z" vectorEffect="non-scaling-stroke" />
            <path d="M6 3.75 8.25 6 6 8.25 3.75 6Z" vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

/** Folded place card: hanji-ivory stock, a fold strip with the club mark, a contact edge at the bottom. */
const CARD =
    "theme-ivory grain relative flex h-full min-h-[8.5rem] flex-col sm:aspect-[4/3] sm:min-h-0 overflow-hidden border-b-2 border-heading/15 text-center";

function Fold() {
    return (
        <span aria-hidden="true" className="relative z-[1] flex h-4 shrink-0 items-center justify-center border-b border-line bg-surface sm:h-5">
            <Lozenge className="size-2 text-accent/70" />
        </span>
    );
}

/** Resting tilt via the CSS `rotate` property; hover straightens + lifts the card (`translate`). */
const seat = (i) => ({ "--tilt": `${TILT[i % TILT.length]}deg` });
const SEAT =
    "w-[calc((100%-(var(--cols)-1)*var(--gap))/var(--cols))] [rotate:var(--tilt)] transition-[rotate,translate] duration-500 ease-club hover:[rotate:0deg] hover:-translate-y-1.5 focus-within:[rotate:0deg] focus-within:-translate-y-1.5";

/**
 * Homepage "Member companies": the club table, set with one place card per member company
 * and one empty seat with a RESERVED stamp (the invitation to apply). Logos print in their own
 * colours, as on real stationery; a company without a logo gets its name set in the display face.
 * Cards wrap 2 / 3 / 4 / 6 per row; a short last row is centred.
 */
export default async function Companies({ data, companies }) {
    const dict = await getDictionary();
    const reservedIndex = companies.length;

    return (
        <section aria-labelledby="companies-title" className="grain relative overflow-hidden border-t border-line bg-bg-warm">
            <div className="container-club section-y relative">
                <div className="grid gap-10 md:grid-cols-12 md:items-end md:gap-8">
                    <div className="md:col-span-7">
                        <SectionLabel>{data.label}</SectionLabel>
                        <SplitHeading id="companies-title" className="mt-8 text-display-md font-light">
                            {data.title}
                        </SplitHeading>
                    </div>
                    <Reveal delay={120} className="md:col-span-4 md:col-start-9">
                        <p>{data.body}</p>
                        <div className="mt-8">
                            <ArrowLink href={data.link.href}>{data.link.label}</ArrowLink>
                        </div>
                    </Reveal>
                </div>

                <SetTheTable className="relative mt-16 md:mt-20">
                    {/* Table top: a dark surface with a double hairline inlay. */}
                    <div data-table aria-hidden="true" className="absolute inset-0 border border-line bg-surface/60" />
                    <div data-table aria-hidden="true" className="absolute inset-2 border border-accent/15 md:inset-3" />

                    {/* Flex-wrap (not grid) so a short last row sits centred, like seats round a table. */}
                    <ul
                        aria-labelledby="companies-title"
                        className="relative flex flex-wrap justify-center gap-x-(--gap) gap-y-7 px-4 py-9 [--cols:2] [--gap:1rem] sm:px-8 sm:[--gap:1.5rem] md:gap-y-10 md:px-12 md:py-14 md:[--cols:3] lg:[--cols:4] xl:[--cols:6] xl:[--gap:1.75rem]"
                    >
                        {companies.map((company, i) => {
                            const Tag = company.url ? "a" : "div";
                            const linkProps = company.url ? { href: company.url, target: "_blank", rel: "noopener noreferrer" } : {};
                            return (
                                <li key={company.key} data-card style={seat(i)} className={SEAT}>
                                    <Tag {...linkProps} className={CARD}>
                                        <Fold />
                                        <span className="relative z-[1] flex flex-1 flex-col items-center justify-center gap-2.5 px-3 py-3 sm:px-4">
                                            {company.logo ? (
                                                <>
                                                    {/* alt="": the name is printed under the logo */}
                                                    <span className="relative block h-9 w-full max-w-[8.5rem] sm:h-11">
                                                        <ClubImage
                                                            media={{ ...company.logo, alt: "", objectPosition: "center" }}
                                                            sizes="136px"
                                                            imgClassName="object-contain!"
                                                        />
                                                    </span>
                                                    <span className="text-[0.625rem] leading-snug uppercase tracking-[0.12em] text-muted sm:text-label sm:tracking-[0.18em]">
                                                        {company.name}
                                                    </span>
                                                </>
                                            ) : (
                                                <span className="font-display text-[1.75rem] leading-[1.05] font-light text-heading">{company.name}</span>
                                            )}
                                        </span>
                                        {company.url ? <span className="sr-only"> {dict.a11y.newTab}</span> : null}
                                    </Tag>
                                </li>
                            );
                        })}

                        {/* The empty seat: the whole card is the invitation. */}
                        <li data-card style={seat(reservedIndex)} className={SEAT}>
                            <Link href={data.cta.link.href} className={`${CARD} group border-dashed`}>
                                <Fold />
                                <span className="relative z-[1] flex flex-1 flex-col items-center justify-center gap-3 px-3 py-2">
                                    <span
                                        data-stamp
                                        className="inline-block -rotate-6 border-2 border-double border-crimson px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-crimson"
                                    >
                                        {data.cta.label}
                                    </span>
                                    {/* Title doubles as the link text (the card is small); the label is for screen readers. */}
                                    <span className="text-sm leading-snug text-heading">
                                        <span className="link-line">{data.cta.title}</span>
                                        <Arrow className="ml-1.5 text-accent group-hover:translate-x-1" />
                                        <span className="sr-only"> — {data.cta.link.label}</span>
                                    </span>
                                </span>
                            </Link>
                        </li>
                    </ul>
                </SetTheTable>
            </div>
        </section>
    );
}
