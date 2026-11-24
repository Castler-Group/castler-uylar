"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type Ym = (id: number, method: string, ...args: unknown[]) => void;

/**
 * Pages here change without a reload, so Yandex.Metrica is started with
 * `defer: true` and told about each page itself (Yandex's guide for such sites:
 * yandex.com/support/metrica/en/code/counter-spa-setup). The first page is sent
 * by the counter code in Analytics.tsx; this sends every page after it.
 */
export function YandexHits({ id }: { id: string }) {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    const url = window.location.href;
    const referer = last.current;
    last.current = url;
    if (referer === null || referer === url) return; // first page: already counted
    const ym = (window as unknown as { ym?: Ym }).ym;
    if (typeof ym === "function") ym(Number(id), "hit", url, { title: document.title, referer });
  }, [pathname, id]);

  return null;
}
