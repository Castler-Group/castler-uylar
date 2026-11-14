"use client";

/** Nothing wider than this is ever served (see app/media/[token]/route.ts). */
const MAX_WIDTH = 1920;

/**
 * next/image loader. House photos and plans come as "/media/<token>" and are
 * resized and watermarked by our own route; admin previews still use Sanity's
 * CDN directly (?w=…&auto=format); local files in /public are served as-is.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  if (src.startsWith("/media/")) return `${src}?w=${Math.min(width, MAX_WIDTH)}`;
  if (src.startsWith("https://cdn.sanity.io/")) {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(quality ?? 75));
    url.searchParams.set("fit", "max");
    url.searchParams.set("auto", "format");
    return url.toString();
  }
  return `${src}?w=${width}`;
}
