/**
 * Serves every photo and floor plan on the public site: the original from
 * Sanity, limited in size, with the Castler watermark burned in. Whatever a
 * visitor saves, drags out or screenshots carries the mark. See lib/media.ts.
 */
import sharp from "sharp";
import { resolveMedia } from "@/lib/media";
import { WORDMARK_PNG_BASE64 } from "@/lib/watermark";

export const runtime = "nodejs";

/** Widths the site asks for; anything else is rounded up to one of these. */
const WIDTHS = [96, 128, 256, 384, 480, 640, 750, 828, 960, 1080, 1200, 1600, 1920];
/** Nothing larger than this ever leaves the server. */
const MAX_WIDTH = 1920;
/** Thumbnails this small are useless to copy and too small to carry a mark. */
const MARK_FROM_WIDTH = 320;

const WORDMARK_ASPECT = 909 / 205;
const tiles = new Map<number, Promise<Buffer>>();

/**
 * One repeat of the watermark pattern for a picture `width` px wide: two
 * tilted wordmarks (the second offset by half a tile, so rows are staggered),
 * each a light mark over a dark shadow — readable on a night render and on a
 * white floor plan alike.
 */
function watermarkTile(width: number): Promise<Buffer> {
  let tile = tiles.get(width);
  if (!tile) {
    const tw = Math.round(width / 2);
    const th = Math.round(tw * 0.62);
    const mw = Math.round(tw * 0.5);
    const mh = Math.round(mw / WORDMARK_ASPECT);
    const href = `data:image/png;base64,${WORDMARK_PNG_BASE64}`;
    const mark = (cx: number, cy: number) => {
      const x = Math.round(cx - mw / 2);
      const y = Math.round(cy - mh / 2);
      const at = `width="${mw}" height="${mh}" transform="rotate(-24 ${cx} ${cy})"`;
      return (
        `<image href="${href}" x="${x + 1}" y="${y + 1}" ${at} opacity="0.12" filter="url(#ink)"/>` +
        `<image href="${href}" x="${x}" y="${y}" ${at} opacity="0.17"/>`
      );
    };
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${tw}" height="${th}">` +
      `<defs><filter id="ink"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter></defs>` +
      mark(tw / 4, th / 4) +
      mark((tw * 3) / 4, (th * 3) / 4) +
      `</svg>`;
    tile = sharp(Buffer.from(svg)).png().toBuffer();
    tiles.set(width, tile);
  }
  return tile;
}

const num = (v: string | null) => {
  const n = Number(v);
  return v != null && Number.isFinite(n) ? n : undefined;
};

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const original = resolveMedia(token);
  if (!original) return new Response("Not found", { status: 404 });

  const q = new URL(req.url).searchParams;
  const asked = Math.min(MAX_WIDTH, Math.max(1, Math.round(num(q.get("w")) ?? 1200)));
  const width = WIDTHS.find((w) => w >= asked) ?? MAX_WIDTH;
  // Share previews / structured data ask for a fixed crop around the focal point.
  const height = num(q.get("h"));
  const crop = height && height >= 100 && height <= 1200 ? Math.round(height) : undefined;
  const jpeg = q.get("fm") === "jpg";

  const upstream = new URL(original);
  upstream.searchParams.set("w", String(width));
  upstream.searchParams.set("q", "90");
  upstream.searchParams.set("fm", "webp");
  if (crop) {
    upstream.searchParams.set("h", String(crop));
    upstream.searchParams.set("fit", "crop");
    upstream.searchParams.set("crop", "focalpoint");
    upstream.searchParams.set("fp-x", String(Math.min(1, Math.max(0, num(q.get("fx")) ?? 0.5))));
    upstream.searchParams.set("fp-y", String(Math.min(1, Math.max(0, num(q.get("fy")) ?? 0.5))));
  } else {
    upstream.searchParams.set("fit", "max");
  }

  let source: Buffer;
  try {
    const res = await fetch(upstream, { cache: "no-store" });
    if (!res.ok) return new Response("Not found", { status: res.status === 404 ? 404 : 502 });
    source = Buffer.from(await res.arrayBuffer());
  } catch {
    return new Response("Upstream error", { status: 502 });
  }

  try {
    let image = sharp(source);
    const meta = await image.metadata();
    const actual = meta.width ?? width;
    if (actual >= MARK_FROM_WIDTH) {
      image = image.composite([{ input: await watermarkTile(actual), tile: true, gravity: "northwest" }]);
    }
    const out = jpeg
      ? await image.flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer()
      : await image.webp({ quality: 80 }).toBuffer();

    return new Response(new Uint8Array(out), {
      headers: {
        "Content-Type": jpeg ? "image/jpeg" : "image/webp",
        // The address is unique per picture and size, so browsers and the
        // host's CDN (s-maxage) can keep it for good — each picture is only
        // processed once.
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Image error", { status: 500 });
  }
}
