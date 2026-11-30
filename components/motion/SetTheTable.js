"use client";

import { useRef } from "react";
import { useGsap } from "./useGsap";

/**
 * "Setting the table": when the board scrolls into view the table top opens out from its
 * centre line, then each place card is set down by hand — dropped in from a loose angle and
 * settling at its own slight tilt, in a wave around the table — and finally the RESERVED
 * stamp is pressed onto the empty seat.
 *
 * Markup contract (server-rendered children):
 *   [data-table]  table top layers (clip-path opens from the centre)
 *   [data-card]   place cards (their resting tilt is the CSS `rotate` property, so GSAP's
 *                 transform never fights it — or the hover lift, which uses `translate`)
 *   [data-stamp]  the stamp on the reserved card
 * Reduced motion / no JS: the table is simply set.
 */
export default function SetTheTable({ className = "", children }) {
    const ref = useRef(null);

    useGsap(ref, ({ gsap, reduce }) => {
        if (reduce) return;
        const root = ref.current;
        const q = (sel) => gsap.utils.toArray(root.querySelectorAll(sel));

        gsap.timeline({ scrollTrigger: { trigger: root, start: "top 75%", once: true } })
            .fromTo(
                q("[data-table]"),
                { clipPath: "inset(0% 50% 0% 50%)" },
                { clipPath: "inset(0% 0% 0% 0%)", duration: 1.2, ease: "expo.inOut", clearProps: "clipPath" },
                0,
            )
            .from(
                q("[data-card]"),
                {
                    y: -44,
                    rotation: () => gsap.utils.random(-11, 11),
                    scale: 1.06,
                    autoAlpha: 0,
                    duration: 1,
                    ease: "expo.out",
                    stagger: { amount: 1, grid: "auto", from: "start" },
                    clearProps: "transform",
                },
                0.55,
            )
            .from(q("[data-stamp]"), { scale: 1.8, rotation: -24, autoAlpha: 0, duration: 0.45, ease: "back.out(2.2)" }, ">-0.15");
    });

    return (
        <div ref={ref} className={className}>
            {children}
        </div>
    );
}
