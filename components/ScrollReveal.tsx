"use client";

import { useEffect } from "react";

/**
 * Motion while scrolling, in every browser (iPhone Safari too): a section's
 * heading, text and each card rise in one after another as they come into
 * view (`.reveal` sections, `.stagger` grids — see [data-reveal] in
 * globals.css). Only what starts BELOW the screen is hidden first, so nothing
 * on screen ever flashes; once shown, the attribute is removed and the
 * element is back to its normal styles (hover lifts, sticky panels…).
 * Nothing moves for visitors who ask their device for less motion.
 */
const TARGETS = ".reveal > :not(.stagger), .reveal > .stagger > *, .stagger > *";
const SHOW_MS = 520;

export function ScrollReveal() {
  useEffect(() => {
    // iPhone Safari only shows :active (the press-in on buttons and cards) when the page listens to touches.
    const touch = () => {};
    document.addEventListener("touchstart", touch, { passive: true });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      return () => document.removeEventListener("touchstart", touch);
    }

    const show = (els: HTMLElement[]) => {
      els.forEach((el, i) => {
        const delay = Math.min(i, 4) * 70;
        el.style.setProperty("--reveal-delay", `${delay}ms`);
        el.dataset.reveal = "in";
        window.setTimeout(() => {
          delete el.dataset.reveal;
          el.style.removeProperty("--reveal-delay");
        }, SHOW_MS + delay + 60);
      });
    };
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement);
        visible.forEach((el) => io.unobserve(el));
        show(visible.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left));
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );
    const seen = new WeakSet<Element>();
    const watch = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        // Already (partly) on screen: leave it alone. Below the screen: hide until it scrolls in.
        if (el.getBoundingClientRect().top < window.innerHeight * 0.94) return;
        el.dataset.reveal = "wait";
        io.observe(el);
      });
    };

    watch(document);
    // New pages and new cards (a filter, «more») arrive later.
    const mo = new MutationObserver((records) => {
      for (const r of records) r.addedNodes.forEach((n) => n instanceof Element && watch(n.parentElement ?? n));
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener("touchstart", touch);
      io.disconnect();
      mo.disconnect();
    };
  }, []);
  return null;
}
