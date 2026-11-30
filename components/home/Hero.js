import ClubImage from "@/components/media/ClubImage";
import ArrowLink from "@/components/ui/ArrowLink";
import HeroIntro from "./HeroIntro";
import HeroSlider from "./HeroSlider";
import { getDictionary } from "@/lib/i18n/server";

const DEFAULT_INTERVAL = 5;

/**
 * Hero: the headline, text and link stay fixed; behind them a background slider (Trade / Culture /
 * Investment by default — admin-editable) changes every `interval` seconds and keeps going under the
 * cursor. Slide changes: the new photo wipes in from the right and slowly settles (scale 1.1 → 1).
 * The h1 is the LCP element — it is never hidden or masked; only decoration animates.
 * Server parts (images, link) are rendered here and handed to the client island as nodes.
 */
export default async function Hero({ data }) {
    const dict = await getDictionary();
    const slides = (data.slides ?? []).filter((s) => s?.image);
    const interval = Math.min(10, Math.max(4, Number(data.interval) || DEFAULT_INTERVAL));

    return (
        <section
            id="hero"
            aria-labelledby="hero-title"
            className="relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden"
        >
            <HeroSlider
                interval={interval}
                t={dict.home.slider}
                slides={slides.map((s, i) => ({
                    label: s.label,
                    caption: s.caption ?? null,
                    // Only the first photo is in the initial HTML (LCP); the rest mount after the loader.
                    photo: <ClubImage media={s.image} preload={i === 0} quality={60} sizes="100vw" />,
                }))}
                title={
                    <h1 id="hero-title" className="text-display-lg font-light">
                        <span className="block">{data.title[0]}</span>
                        {data.title[1] ? <span className="block text-accent">{data.title[1]}</span> : null}
                    </h1>
                }
                body={data.body}
                cta={<ArrowLink href={data.cta.href}>{data.cta.label}</ArrowLink>}
            />
            <HeroIntro targetId="hero" />
        </section>
    );
}
