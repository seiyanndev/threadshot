"use client";

import { useEffect } from "react";

/**
 * Entrances: every element marked data-reveal rises in once as it scrolls
 * into view, staggered by its data-reveal value (0, 1, 2 ...). Content is
 * only hidden after this script runs, so it never stays hidden without it.
 */
export function RevealOnScroll() {
  useEffect(() => {
    const root = document.documentElement;
    const items = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const shown = (el: HTMLElement) => el.classList.add("is-in");

    // Anything already on screen is shown straight away, without a flash.
    const vh = window.innerHeight;
    for (const el of items) if (el.getBoundingClientRect().top < vh * 0.92) shown(el);
    root.classList.add("js-reveal");

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            shown(e.target as HTMLElement);
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const el of items) if (!el.classList.contains("is-in")) io.observe(el);
    return () => io.disconnect();
  }, []);

  return null;
}
