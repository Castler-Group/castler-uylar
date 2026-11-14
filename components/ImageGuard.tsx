"use client";

import { useEffect } from "react";

/**
 * Makes house pictures awkward to lift off the page: no drag-out anywhere,
 * and no right-click / long-press menu on the gallery, the full-screen
 * viewer and the floor plans (data-protected="strict"). Cards keep their
 * menu, because people open houses in new tabs from it — there the picture
 * simply isn't clickable (see [data-protected] in globals.css).
 *
 * This only slows copying down. What actually protects the concepts is the
 * watermark burned into every picture by app/media/[token]/route.ts.
 */
export function ImageGuard() {
  useEffect(() => {
    const inside = (e: Event, selector: string) => e.target instanceof Element && e.target.closest(selector) !== null;
    const noMenu = (e: Event) => {
      if (inside(e, '[data-protected="strict"]')) e.preventDefault();
    };
    const noDrag = (e: Event) => {
      if (inside(e, "[data-protected], img")) e.preventDefault();
    };
    document.addEventListener("contextmenu", noMenu);
    document.addEventListener("dragstart", noDrag);
    return () => {
      document.removeEventListener("contextmenu", noMenu);
      document.removeEventListener("dragstart", noDrag);
    };
  }, []);
  return null;
}
