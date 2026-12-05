/**
 * «Muallif kabineti» — the numbers a partner architect sees about their plans,
 * worked out from what the site already records (site_events, lib/track.ts)
 * and from the orders. Pure: no database, no dates from the clock — the caller
 * passes "now". Tested in lib/authorStats.test.mjs.
 *
 * Buyers stay anonymous here: only counts and amounts leave this file.
 */

export interface StatEvent {
  at: string;
  type: "view" | "leave" | "click" | "calc" | "lead";
  path: string;
  session: string;
  visitor: string;
  seconds: number | null;
  scroll: number | null;
  label: string | null;
}

export interface StatOrder {
  house_code: number | null;
  price_uzs: number | null;
  status: "new" | "paid" | "cancelled";
  created_at: string;
  paid_at: string | null;
}

export interface PlanStats {
  code: number;
  /** Times the plan's page was opened (both languages). */
  views: number;
  /** Different visitors who opened it. */
  people: number;
  /** Typical time on the page per visit, seconds (median); null before anyone left the page. */
  medianSeconds: number | null;
  /** Typical depth read, % of the page (median); null when unknown. */
  medianScroll: number | null;
  /** Photos flipped or enlarged on the page. */
  photoClicks: number;
  /** Times the plan was put in the cart (from its page or a catalogue card). */
  cartAdds: number;
}

const TASHKENT_MS = 5 * 3_600_000;
const DAY_MS = 86_400_000;

/** "2026-12-04" — the day in Tashkent. */
export const tashkentDay = (ms: number): string => new Date(ms + TASHKENT_MS).toISOString().slice(0, 10);
/** "2026-12" — the month in Tashkent. */
export const tashkentMonth = (ms: number): string => tashkentDay(ms).slice(0, 7);

/** "/uz/loyihalar/112-ravoqli-uy" → 112; any other page → null. */
export function planCodeOf(path: string): number | null {
  const m = /^\/(?:uz|ru)\/loyihalar\/(\d+)(?:[-/?#]|$)/.exec(path);
  return m ? Number(m[1]) : null;
}

/** Photo buttons on a plan page (components/Gallery.tsx), both languages. */
const PHOTO_LABEL = /^(keyingi rasm|oldingi rasm|rasmni kattalashtirish|следующее фото|предыдущее фото|увеличить фото)$/i;
/**
 * Putting a plan in the cart: the events the cart buttons send themselves —
 * «Savatga №112 (katalog)» (components/CartControls.tsx), «Savatga №112 ishchi»
 * and «Sotib olish №112 ishchi» (components/PackagePicker.tsx). The ordinary
 * click on the same button is recorded too; it is not counted, or every add
 * would count twice.
 */
const CART_LABEL = /^(?:Savatga|Sotib olish) №\s*(\d+)/;

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** The plan a cart event is for, from its label; null for any other click. */
function cartCodeOf(e: StatEvent): number | null {
  const m = e.label ? CART_LABEL.exec(e.label) : null;
  return m ? Number(m[1]) : null;
}

/** Each plan's numbers for events at or after `sinceMs`. Plans with no visits get zeros. */
export function planStats(events: StatEvent[], codes: number[], sinceMs: number): Map<number, PlanStats> {
  const wanted = new Set(codes);
  const out = new Map<number, PlanStats>();
  for (const code of codes) out.set(code, { code, views: 0, people: 0, medianSeconds: null, medianScroll: null, photoClicks: 0, cartAdds: 0 });

  const people = new Map<number, Set<string>>();
  // Time and scroll per visit of a page: a page left several times (tab hidden and back) adds up.
  const visitSeconds = new Map<string, number>();
  const visitScroll = new Map<string, number>();

  for (const e of events) {
    if (Date.parse(e.at) < sinceMs) continue;
    if (e.type === "click") {
      const cart = cartCodeOf(e);
      if (cart !== null && wanted.has(cart)) out.get(cart)!.cartAdds++;
    }
    const code = planCodeOf(e.path);
    if (code === null || !wanted.has(code)) continue;
    const s = out.get(code)!;
    if (e.type === "view") {
      s.views++;
      if (!people.has(code)) people.set(code, new Set());
      people.get(code)!.add(e.visitor);
    } else if (e.type === "leave") {
      const key = `${code}|${e.session}`;
      if (e.seconds != null) visitSeconds.set(key, (visitSeconds.get(key) ?? 0) + e.seconds);
      if (e.scroll != null) visitScroll.set(key, Math.max(visitScroll.get(key) ?? 0, e.scroll));
    } else if (e.type === "click" && e.label && PHOTO_LABEL.test(e.label.trim())) {
      s.photoClicks++;
    }
  }

  for (const [code, s] of out) {
    s.people = people.get(code)?.size ?? 0;
    const prefix = `${code}|`;
    s.medianSeconds = median([...visitSeconds].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v));
    s.medianScroll = median([...visitScroll].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v));
  }
  return out;
}

/** Views of one plan per day for the last `days` days up to `nowMs` (Tashkent days), oldest first. */
export function dailyViews(events: StatEvent[], code: number, nowMs: number, days = 30): { day: string; views: number }[] {
  const out = Array.from({ length: days }, (_, i) => ({ day: tashkentDay(nowMs - (days - 1 - i) * DAY_MS), views: 0 }));
  const index = new Map(out.map((d, i) => [d.day, i]));
  for (const e of events) {
    if (e.type !== "view" || planCodeOf(e.path) !== code) continue;
    const i = index.get(tashkentDay(Date.parse(e.at)));
    if (i !== undefined) out[i].views++;
  }
  return out;
}

/** The average plan in the catalogue over the same period: views and typical time. */
export function catalogueAverage(all: Map<number, PlanStats>): { views: number; seconds: number | null } {
  const list = [...all.values()];
  if (!list.length) return { views: 0, seconds: null };
  const views = list.reduce((a, s) => a + s.views, 0) / list.length;
  return { views, seconds: median(list.map((s) => s.medianSeconds).filter((v): v is number => v !== null)) };
}

/** 1.4 = viewed 1.4 times as often as the average plan; null when there's nothing to compare with yet. */
export function viewsRatio(views: number, average: number): number | null {
  if (average <= 0) return null;
  return Math.round((views / average) * 10) / 10;
}

/** Requests (any order for the plan, made in the period) and sales (paid in the period). */
export function orderCounts(orders: StatOrder[], code: number, sinceMs: number): { requests: number; sold: number } {
  let requests = 0;
  let sold = 0;
  for (const o of orders) {
    if (o.house_code !== code) continue;
    if (Date.parse(o.created_at) >= sinceMs) requests++;
    if (o.status === "paid" && o.paid_at && Date.parse(o.paid_at) >= sinceMs) sold++;
  }
  return { requests, sold };
}

/** The author's share of one sale, rounded to whole so'm. */
export const authorShare = (price: number | null, ratePct: number): number => Math.round(((price ?? 0) * ratePct) / 100);

/**
 * What an author earned, per month of the sale (Tashkent), newest first: paid
 * orders of their plans × that plan's share. Cancelled and unpaid orders don't count.
 */
export function earningsByMonth(orders: StatOrder[], rates: Map<number, number>): { month: string; sales: number; amount: number }[] {
  const months = new Map<string, { sales: number; amount: number }>();
  for (const o of orders) {
    if (o.status !== "paid" || !o.paid_at || o.house_code === null) continue;
    const rate = rates.get(o.house_code);
    if (rate === undefined) continue;
    const month = tashkentMonth(Date.parse(o.paid_at));
    const m = months.get(month) ?? { sales: 0, amount: 0 };
    m.sales++;
    m.amount += authorShare(o.price_uzs, rate);
    months.set(month, m);
  }
  return [...months].map(([month, m]) => ({ month, ...m })).sort((a, b) => b.month.localeCompare(a.month));
}
