"use client";

import { useRef } from "react";
import { useGsap } from "./useGsap";

/**
 * A register being ruled, then filled in: when the board scrolls into view its hairlines
 * draw themselves (horizontal left→right, vertical top→bottom) in a diagonal wave across
 * the grid, then each entry rises out of its mask in the same order.
 *
 * Markup contract (children, server-rendered):
 *   [data-rule="x"] / [data-rule="y"]  hairline spans (scaleX / scaleY from 0)
 *   [data-cell]                        one grid cell (drives the diagonal stagger)
 *   [data-cell-name]                   text inside an overflow-hidden mask (rises)
 *   [data-cell-fade]                   secondary bits (fade + lift)
 * Without JS or with reduced motion everything is simply drawn.
 */
export default function RuledBoard({ className = "", children }) {
    const ref = useRef(null);

    useGsap(ref, ({ gsap, reduce }) => {
        if (reduce) return;
        const root = ref.current;
        const q = (sel) => gsap.utils.toArray(root.querySelectorAll(sel));
        const wave = (amount) => ({ amount, grid: "auto", from: "start" });

        gsap.timeline({ scrollTrigger: { trigger: root, start: "top 78%", once: true } })
            .from(q('[data-rule="x"]'), { scaleX: 0, duration: 1.2, ease: "expo.inOut", stagger: wave(0.7) }, 0)
            .from(q('[data-rule="y"]'), { scaleY: 0, duration: 1.2, ease: "expo.inOut", stagger: wave(0.7) }, 0.12)
            .from(q("[data-cell-name]"), { yPercent: 110, duration: 1.1, ease: "expo.out", stagger: wave(0.6) }, 0.55)
            .from(q("[data-cell-fade]"), { autoAlpha: 0, y: 10, duration: 0.9, ease: "power2.out", stagger: wave(0.6) }, 0.75);
    });

    return (
        <div ref={ref} className={className}>
            {children}
        </div>
    );
}
