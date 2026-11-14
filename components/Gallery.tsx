"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Img } from "@/lib/houses";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, ExpandIcon } from "./icons";

export function Gallery({ images, title, alts }: { images: Img[]; title: string; alts: string[] }) {
  const t = useTranslations("house");
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const thumbs = useRef<HTMLDivElement>(null);
  const count = images.length;
  const current = images[index];

  const go = useCallback((delta: number) => setIndex((i) => (i + delta + count) % count), [count]);

  // Keep the active thumbnail in view as the visitor steps through — moving
  // only the strip itself, never the page.
  useEffect(() => {
    const strip = thumbs.current;
    const el = strip?.children[index] as HTMLElement | undefined;
    if (!strip || !el) return;
    strip.scrollTo({ left: el.offsetLeft - (strip.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
  }, [index]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  const arrowCls =
    "pointer-events-auto grid h-11 w-11 place-items-center rounded-full bg-white/90 text-ink shadow-card backdrop-blur transition-colors hover:bg-ink hover:text-white";

  return (
    <div>
      {/* data-protected="strict": no drag, no right-click or long-press menu. */}
      <div data-protected="strict" className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-paper-2 shadow-card">
        <button type="button" onClick={() => setOpen(true)} aria-label={t("enlarge")} className="absolute inset-0 cursor-zoom-in">
          <Image
            key={current.url}
            src={current.url}
            alt={alts[index] ?? title}
            fill
            priority={index === 0}
            sizes="(min-width: 1024px) 60vw, 100vw"
            placeholder={current.lqip ? "blur" : "empty"}
            blurDataURL={current.lqip}
            style={{ objectPosition: current.position }}
            className="object-cover"
          />
        </button>
        {count > 1 && (
          <>
            <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between md:inset-x-4">
              <button type="button" onClick={() => go(-1)} aria-label={t("prev")} className={arrowCls}>
                <ChevronLeftIcon />
              </button>
              <button type="button" onClick={() => go(1)} aria-label={t("next")} className={arrowCls}>
                <ChevronRightIcon />
              </button>
            </div>
            <span className="chip pointer-events-none absolute bottom-4 left-4 bg-ink/75 text-white backdrop-blur">
              {t("photoCount", { n: index + 1, total: count })}
            </span>
          </>
        )}
        <span className="pointer-events-none absolute bottom-4 right-4 grid h-9 w-9 place-items-center rounded-full bg-ink/75 text-white backdrop-blur">
          <ExpandIcon className="h-4 w-4" />
        </span>
      </div>

      {count > 1 && (
        <div ref={thumbs} data-protected className="no-scrollbar relative mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`${i + 1}`}
              aria-current={i === index}
              className={`relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-[14px] transition sm:w-28 ${
                i === index ? "ring-2 ring-ink ring-offset-2 ring-offset-canvas" : "opacity-60 hover:opacity-100"
              }`}
            >
              <Image src={img.url} alt={alts[i] ?? ""} fill sizes="112px" className="object-cover" style={{ objectPosition: img.position }} />
            </button>
          ))}
        </div>
      )}

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/95" />
          <Dialog.Content className="fixed inset-0 z-50 flex flex-col p-3 sm:p-6">
            <div className="flex items-center justify-between gap-4 text-cream">
              <Dialog.Title className="truncate text-[15px] font-semibold">
                {title} <span className="text-cream/55">· {t("photoCount", { n: index + 1, total: count })}</span>
              </Dialog.Title>
              <Dialog.Close
                aria-label={t("close")}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-cream transition-colors hover:bg-white hover:text-ink"
              >
                <CloseIcon />
              </Dialog.Close>
            </div>
            <div data-protected="strict" className="relative mt-3 flex-1">
              <Image src={current.url} alt={alts[index] ?? title} fill sizes="100vw" className="object-contain" />
              {count > 1 && (
                <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between sm:inset-x-2">
                  <button type="button" onClick={() => go(-1)} aria-label={t("prev")} className={arrowCls}>
                    <ChevronLeftIcon />
                  </button>
                  <button type="button" onClick={() => go(1)} aria-label={t("next")} className={arrowCls}>
                    <ChevronRightIcon />
                  </button>
                </div>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
