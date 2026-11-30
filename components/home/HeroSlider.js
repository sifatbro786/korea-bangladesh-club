"use client";

import { useEffect, useRef, useState } from "react";
import { afterLoaderIdle, onLoaderDone } from "@/lib/motion/runtime";

const SWIPE_PX = 48;
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Background slider behind the fixed hero text.
 *
 * Timing lives in CSS: the active slide's progress hairline runs a `hero-progress` animation of
 * `--interval`; its `animationend` advances the slide. Pausing = `animation-play-state: paused`, so
 * resume continues where it stopped. It pauses only when the visitor presses Pause, the hero is off
 * screen or the tab is hidden — NOT on hover (client request). Reduced motion: no autoplay (the
 * progress animation is off), the switcher still works.
 *
 * Slides 2+ mount their <img> only after the loader + idle, so they never compete with the LCP image.
 */
export default function HeroSlider({ slides, interval, t, title, body, cta }) {
    const count = slides.length;
    const [index, setIndex] = useState(0);
    const [prev, setPrev] = useState(-1);
    const [started, setStarted] = useState(false); // loader finished → the clock may run
    const [mounted, setMounted] = useState(false); // other photos may load
    const [paused, setPaused] = useState(false); // visitor pressed Pause
    const [onScreen, setOnScreen] = useState(true);
    const [reduce, setReduce] = useState(false);
    const rootRef = useRef(null);
    const swipe = useRef(null);

    useEffect(() => onLoaderDone(() => setStarted(true)), []);

    useEffect(() => {
        let alive = true;
        afterLoaderIdle().then(() => alive && setMounted(true));
        return () => {
            alive = false;
        };
    }, []);

    useEffect(() => {
        const mq = window.matchMedia(REDUCE_QUERY);
        const sync = () => setReduce(mq.matches);
        sync();
        mq.addEventListener("change", sync);
        return () => mq.removeEventListener("change", sync);
    }, []);

    // Off screen or hidden tab → hold the clock (no wasted work, no slide changes nobody sees).
    useEffect(() => {
        const hero = rootRef.current?.closest("section");
        if (!hero) return;
        let inView = true;
        const update = () => setOnScreen(inView && document.visibilityState === "visible");
        const io = new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting;
            update();
        });
        io.observe(hero);
        document.addEventListener("visibilitychange", update);
        return () => {
            io.disconnect();
            document.removeEventListener("visibilitychange", update);
        };
    }, []);

    const goTo = (next) => {
        const target = ((next % count) + count) % count;
        if (target === index) return;
        setMounted(true);
        setPrev(index);
        setIndex(target);
    };

    if (!count) return null;

    const playing = started && !paused && onScreen && count > 1;

    const onPointerDown = (e) => {
        if (e.pointerType === "mouse") return;
        swipe.current = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start) return;
        const dx = e.clientX - start.x;
        if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - start.y)) goTo(index + (dx < 0 ? 1 : -1));
    };
    const onKeyDown = (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const next = index + (e.key === "ArrowRight" ? 1 : -1);
        goTo(next);
        rootRef.current?.querySelectorAll("[data-slide-button]")[((next % count) + count) % count]?.focus();
    };

    return (
        <div
            ref={rootRef}
            className="contents"
            data-moved={prev >= 0 ? "" : undefined}
            style={{ "--interval": `${interval}s` }}
        >
            {/* Photos (decorative; the text carries the meaning) */}
            <div
                aria-hidden="true"
                className="hero-pane absolute inset-0 -z-10 touch-pan-y"
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerCancel={() => (swipe.current = null)}
            >
                {slides.map((s, i) => {
                    const state = i === index ? "active" : i === prev ? "leaving" : "idle";
                    return (
                        <div key={i} className="hero-photo absolute inset-0" data-state={state}>
                            {i === 0 || mounted ? s.photo : null}
                        </div>
                    );
                })}
                {/* Top scrim keeps the header legible over bright skies. */}
                <div className="absolute inset-x-0 top-0 z-[5] h-72 bg-[linear-gradient(to_bottom,rgb(11_12_14/0.6),rgb(11_12_14/0.25)_55%,transparent)]" />
                <div className="absolute inset-0 z-[5] bg-[linear-gradient(to_top,var(--color-bg)_8%,rgb(11_12_14/0.55)_45%,rgb(11_12_14/0.15)_75%)]" />
                <div
                    className="glow-lamp absolute inset-0 z-[5]"
                    style={{ "--gx": "16%", "--gy": "78%", "--gs": "62%", "--ga": 0.16 }}
                />
            </div>

            <div className="hero-content container-club pb-14 pt-40 md:pb-20">
                {title}

                <div className="mt-10 grid gap-10 md:mt-14 md:grid-cols-12 md:items-end">
                    <div className="hero-fade md:col-span-6 lg:col-span-5" style={{ "--d": "0.35s" }}>
                        <p className="max-w-[46ch] text-lg text-heading/80">{body}</p>
                        <div className="mt-8">{cta}</div>
                    </div>

                    {count > 1 ? (
                        <div
                            className="hero-fade md:col-span-6 md:col-start-7 lg:col-span-5 lg:col-start-8"
                            style={{ "--d": "0.5s" }}
                        >
                            {/* Current slide's line — announced politely only while the visitor drives it. */}
                            <div className="grid" aria-live={playing ? "off" : "polite"} aria-atomic="true">
                                {slides.map((s, i) => (
                                    <p
                                        key={i}
                                        className="hero-caption [grid-area:1/1] text-sm text-heading/75"
                                        data-state={i === index ? "active" : i === prev ? "leaving" : "idle"}
                                        aria-hidden={i !== index || undefined}
                                    >
                                        <span className="text-accent">{s.label}</span>
                                        {s.caption ? <span> — {s.caption}</span> : null}
                                    </p>
                                ))}
                            </div>

                            <div className="mt-5 flex items-end gap-6">
                                <ol aria-label={t.controls} className="flex flex-1 gap-4" onKeyDown={onKeyDown}>
                                    {slides.map((s, i) => {
                                        const current = i === index;
                                        return (
                                            <li key={i} className="min-w-0 flex-1">
                                                <button
                                                    type="button"
                                                    data-slide-button
                                                    tabIndex={current ? 0 : -1}
                                                    aria-current={current || undefined}
                                                    aria-label={t.show
                                                        .replace("{n}", i + 1)
                                                        .replace("{total}", count)
                                                        .replace("{label}", s.label)}
                                                    onClick={() => goTo(i)}
                                                    className={`group block w-full py-2 text-left text-label uppercase tracking-label transition-colors duration-500 ${
                                                        current ? "text-heading" : "text-muted hover:text-heading/80"
                                                    }`}
                                                >
                                                    <span className="block truncate">{s.label}</span>
                                                    <span className="relative mt-3 block h-px overflow-hidden bg-line">
                                                        <span
                                                            className="hero-progress absolute inset-0 bg-accent"
                                                            data-active={current || undefined}
                                                            data-playing={(current && playing) || undefined}
                                                            onAnimationEnd={(e) => {
                                                                if (current && e.animationName === "hero-progress") goTo(index + 1);
                                                            }}
                                                        />
                                                    </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ol>
                                {reduce ? null : (
                                    <button
                                        type="button"
                                        onClick={() => setPaused((p) => !p)}
                                        aria-label={paused ? t.playLabel : t.pauseLabel}
                                        className="flex shrink-0 items-center gap-2 py-2 text-label uppercase tracking-label text-muted transition-colors hover:text-heading"
                                    >
                                        <svg aria-hidden="true" viewBox="0 0 12 12" className="size-2.5" fill="currentColor">
                                            {paused ? <path d="M2.5 1.5v9l8-4.5z" /> : <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" />}
                                        </svg>
                                        {paused ? t.play : t.pause}
                                    </button>
                                )}
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
