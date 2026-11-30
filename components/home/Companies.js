import ClubImage from "@/components/media/ClubImage";
import Reveal from "@/components/motion/Reveal";
import RuledBoard from "@/components/motion/RuledBoard";
import SplitHeading from "@/components/motion/SplitHeading";
import ArrowLink from "@/components/ui/ArrowLink";
import LineArt from "@/components/ui/LineArt";
import SectionLabel from "@/components/ui/SectionLabel";
import { getDictionary } from "@/lib/i18n/server";

/** Hairlines drawn by RuledBoard: each cell rules its own top + left edge; the board adds right + bottom. */
function Rules() {
    return (
        <>
            <span data-rule="x" aria-hidden="true" className="absolute inset-x-0 top-0 h-px origin-left bg-line" />
            <span data-rule="y" aria-hidden="true" className="absolute inset-y-0 left-0 w-px origin-top bg-line" />
        </>
    );
}

/** Hairline lozenge (same mark as SectionLabel) — appears in the corner on hover. */
function Lozenge({ className = "" }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" className={className}>
            <path d="M6 .75 11.25 6 6 11.25.75 6Z" vectorEffect="non-scaling-stroke" />
            <path d="M6 3.75 8.25 6 6 8.25 3.75 6Z" vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

const CELL =
    "group relative flex min-h-[5.5rem] flex-col justify-between gap-6 px-5 py-6 transition-colors duration-500 ease-club sm:min-h-[11rem] sm:px-7 sm:py-7";

/**
 * Homepage "Member companies": an ivory register ruled in hairlines (changhoji lattice),
 * one cell per company + a closing cell inviting corporate members. 11 companies + 1 = 12
 * cells, so the grid closes cleanly at 1 / 2 / 3 / 4 columns.
 * A company with a logo shows it (greyscale, colour on hover); without one, its name is set
 * as a wordmark in the display face — no invented logos.
 */
export default async function Companies({ data, companies }) {
    const dict = await getDictionary();

    return (
        <section aria-labelledby="companies-title" className="theme-ivory grain relative overflow-hidden">
            <LineArt variant="lattice" className="absolute -top-24 -right-24 size-[26rem] text-accent opacity-[0.08] md:size-[34rem]" />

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

                <RuledBoard className="relative mt-16 md:mt-20">
                    <ul aria-labelledby="companies-title" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {companies.map((company) => {
                            const Tag = company.url ? "a" : "div";
                            const linkProps = company.url ? { href: company.url, target: "_blank", rel: "noopener noreferrer" } : {};
                            return (
                                <li key={company.key} data-cell className="relative">
                                    <Rules />
                                    <Tag {...linkProps} className={`${CELL} h-full hover:bg-surface`}>
                                        <Lozenge className="absolute top-5 right-5 size-3 text-accent opacity-0 transition-opacity duration-500 group-hover:opacity-100 sm:top-7 sm:right-7" />

                                        {company.logo ? (
                                            <div data-cell-fade className="relative h-12 w-full max-w-44">
                                                <ClubImage
                                                    media={company.logo}
                                                    sizes="176px"
                                                    imgClassName="object-contain! object-left grayscale opacity-80 transition duration-500 group-hover:grayscale-0 group-hover:opacity-100"
                                                />
                                            </div>
                                        ) : null}

                                        <span className="block overflow-hidden pb-1 transition-transform duration-700 ease-club group-hover:translate-x-1.5 sm:mt-auto">
                                            <span
                                                data-cell-name
                                                className={
                                                    company.logo
                                                        ? "block text-sm text-heading"
                                                        : "block font-display text-[1.75rem] leading-[1.12] font-light text-heading [hyphens:auto] break-words"
                                                }
                                            >
                                                {company.name}
                                            </span>
                                        </span>

                                        {company.url ? <span className="sr-only"> {dict.a11y.newTab}</span> : null}
                                    </Tag>
                                </li>
                            );
                        })}

                        {/* Closing cell: the open seat. */}
                        <li data-cell className="relative">
                            <Rules />
                            <div className={`${CELL} h-full bg-surface/60`}>
                                <p data-cell-fade className="eyebrow text-accent">
                                    {data.cta.label}
                                </p>
                                <div>
                                    <span className="block overflow-hidden pb-1">
                                        <span data-cell-name className="block text-lg leading-snug text-heading">
                                            {data.cta.title}
                                        </span>
                                    </span>
                                    <div data-cell-fade className="mt-5">
                                        <ArrowLink href={data.cta.link.href}>{data.cta.link.label}</ArrowLink>
                                    </div>
                                </div>
                            </div>
                        </li>
                    </ul>

                    {/* Closing edges of the board. */}
                    <span data-rule="x" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px origin-left bg-line" />
                    <span data-rule="y" aria-hidden="true" className="absolute inset-y-0 right-0 w-px origin-top bg-line" />
                </RuledBoard>
            </div>
        </section>
    );
}
