import type { HouseSummary } from "./houses";
import { STYLES, type Style } from "./vocab.ts";

// "Fits my plot" thresholds: a house shows up when it needs at most this
// much land / frontage — what a buyer actually knows about their plot.
export const PLOT_OPTIONS = [2, 3, 4, 5, 6, 8, 10, 15, 20];
export const WIDTH_OPTIONS = [10, 12, 15, 18, 20, 25, 30];
export const BEDROOM_OPTIONS = [2, 3, 4, 5];

/** The side panel's "house size" buttons (m², ends included). */
export const AREA_BUCKETS: { min?: number; max?: number }[] = [{ max: 400 }, { min: 401, max: 600 }, { min: 601, max: 800 }, { min: 801 }];

/** The side panel's price buttons, in million so'm — the plan's main (Ishchi) price, the one on the cards. */
export const PRICE_BUCKETS = ["-7", "7-10", "10-15", "15-"] as const;

/** "7-10" → [7 000 000, 10 000 000]; "-7" / "15-" leave one side open. Anything else → null. */
export function priceRange(narx: string | undefined): [number | undefined, number | undefined] | null {
  const m = narx?.match(/^(\d{1,3})?-(\d{1,3})?$/);
  if (!m || (!m[1] && !m[2])) return null;
  return [m[1] ? Number(m[1]) * 1_000_000 : undefined, m[2] ? Number(m[2]) * 1_000_000 : undefined];
}

/**
 * "Up to" options that actually change something: each one shown must find
 * more houses than the one before, and the list stops at the option that
 * already finds them all (no "up to 30 m" that matches the same as "up to 25 m").
 */
export function usefulLimits(options: number[], count: (limit: number) => number, total: number): number[] {
  const out: number[] = [];
  let last = 0;
  for (const limit of options) {
    const c = count(limit);
    if (c === 0 || c <= last) continue;
    out.push(limit);
    last = c;
    if (c >= total) break;
  }
  return out;
}

export const SORT_KEYS = ["new", "cheap", "expensive", "small", "large"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface Filters {
  /** max sotix the house may need */
  sotix?: number;
  /** exact number of floors */
  qavat?: number;
  /** max plot width (m) the house may need */
  eni?: number;
  /** at least this many bedrooms */
  xona?: number;
  uslub?: Style;
  min?: number;
  max?: number;
  /** price range in million so'm: "7-10", "-7", "15-" */
  narx?: string;
  q?: string;
  sort: SortKey;
}

const num = (v: string | null) => {
  const n = v == null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function parseFilters(sp: URLSearchParams): Filters {
  const style = sp.get("uslub");
  const sort = sp.get("sort");
  return {
    sotix: num(sp.get("sotix")),
    qavat: num(sp.get("qavat")),
    eni: num(sp.get("eni")),
    xona: num(sp.get("xona")),
    uslub: style && Object.hasOwn(STYLES, style) ? (style as Style) : undefined,
    min: num(sp.get("min")),
    max: num(sp.get("max")),
    narx: priceRange(sp.get("narx") ?? undefined) ? (sp.get("narx") as string) : undefined,
    q: sp.get("q")?.trim().slice(0, 120) || undefined,
    sort: SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : "new",
  };
}

export function filtersToQuery(f: Filters): string {
  const sp = new URLSearchParams();
  if (f.sotix) sp.set("sotix", String(f.sotix));
  if (f.qavat) sp.set("qavat", String(f.qavat));
  if (f.eni) sp.set("eni", String(f.eni));
  if (f.xona) sp.set("xona", String(f.xona));
  if (f.uslub) sp.set("uslub", f.uslub);
  if (f.min) sp.set("min", String(f.min));
  if (f.max) sp.set("max", String(f.max));
  if (f.narx) sp.set("narx", f.narx);
  if (f.q) sp.set("q", f.q);
  if (f.sort !== "new") sp.set("sort", f.sort);
  return sp.toString();
}

export function hasActiveFilters(f: Filters): boolean {
  return Boolean(f.sotix || f.qavat || f.eni || f.xona || f.uslub || f.q || f.min || f.max || f.narx);
}

export function applyFilters(houses: HouseSummary[], f: Filters): HouseSummary[] {
  const normalize = (value: string) => value.toLowerCase().replace(/[‘’ʻʼ']/g, "");
  const terms = f.q ? normalize(f.q).split(/\s+/) : [];
  const [pMin, pMax] = priceRange(f.narx) ?? [undefined, undefined];
  const list = houses.filter(
    (h) =>
      (!f.sotix || h.plotSotix <= f.sotix) &&
      (!f.qavat || h.floors === f.qavat) &&
      // Unknown width can't be promised to fit, so it's left out once the
      // visitor asks for a width.
      (!f.eni || (h.minPlotWidth != null && h.minPlotWidth <= f.eni)) &&
      (!f.xona || h.bedrooms >= f.xona) &&
      (!f.uslub || h.style === f.uslub) &&
      (!f.min || h.totalArea >= f.min) &&
      (!f.max || h.totalArea <= f.max) &&
      (!pMin || h.priceUzs >= pMin) &&
      (!pMax || h.priceUzs <= pMax) &&
      terms.every((term) => normalize([
        h.code, h.name, h.floors, h.totalArea,
        h.style && STYLES[h.style].uz, h.style && STYLES[h.style].ru,
      ].join(" ")).includes(term)),
  );
  const by: Record<SortKey, (a: HouseSummary, b: HouseSummary) => number> = {
    new: (a, b) => b.code - a.code,
    cheap: (a, b) => a.priceUzs - b.priceUzs,
    expensive: (a, b) => b.priceUzs - a.priceUzs,
    small: (a, b) => a.totalArea - b.totalArea,
    large: (a, b) => b.totalArea - a.totalArea,
  };
  return list.sort(by[f.sort]);
}
