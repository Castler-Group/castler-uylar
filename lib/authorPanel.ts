import "server-only";

import type { Locale } from "@/i18n/routing";
import { authorShare, catalogueAverage, dailyViews, earningsByMonth, orderCounts, planStats, tashkentMonth, viewsRatio, type PlanStats } from "./authorStats";
import { allArchitects, allPayouts, allPlanAuthors, ordersFor, payoutsOf, planEvents, plansOf, submissionsOf, type Architect, type Payout, type PlanAuthor, type Submission } from "./authors";
import { getHouses, type House } from "./houses";

/**
 * Putting a partner architect's panel together — and the admin's overview of
 * all of them — from lib/authors.ts (the data) and lib/authorStats.ts (the
 * sums). The time of the request is read here, not in the pages.
 */

export type Period = "7" | "30" | "all";

export interface AuthorPlanCard {
  code: number;
  ratePct: number;
  house: House | null;
  stats: PlanStats;
  days: { day: string; views: number }[];
  requests: number;
  sold: number;
  earned: number;
  /** Views compared with the average catalogue plan; null when there's nothing to compare yet. */
  ratio: number | null;
}

export interface AuthorMonth {
  month: string;
  sales: number;
  amount: number;
  payout: Payout | null;
}

const DAY_MS = 86_400_000;

/** Everything the panel shows, for the chosen period (default 30 days; "all" = since the counter started). */
export async function authorPanelData(author: Architect, period: Period, locale: Locale): Promise<{ cards: AuthorPlanCard[]; months: AuthorMonth[]; submissions: Submission[] }> {
  const now = Date.now();
  const sinceMs = period === "all" ? 0 : now - Number(period) * DAY_MS;
  // The 30 daily bars need 30 days even when the period is 7.
  const loadSince = Math.min(sinceMs, now - 30 * DAY_MS);

  const [plans, houses, submissions, payouts] = await Promise.all([plansOf(author.id), getHouses(locale), submissionsOf(author.id), payoutsOf(author.id)]);
  const codes = plans.map((p) => p.house_code);
  const [events, orders] = await Promise.all([planEvents(loadSince), ordersFor(codes)]);

  // Every plan in the catalogue, for "compared with the average plan".
  const catalogue = [...new Set([...houses.filter((h) => !h.isSample).map((h) => h.code), ...codes])];
  const all = planStats(events, catalogue, sinceMs);
  const average = catalogueAverage(all);
  const byCode = new Map(houses.map((h) => [h.code, h]));

  const cards = plans.map((p) => {
    const stats = all.get(p.house_code)!;
    const paidInPeriod = orders.filter((o) => o.house_code === p.house_code && o.status === "paid" && o.paid_at && Date.parse(o.paid_at) >= sinceMs);
    return {
      code: p.house_code,
      ratePct: p.rate_pct,
      house: byCode.get(p.house_code) ?? null,
      stats,
      days: dailyViews(events, p.house_code, now, 30),
      ...orderCounts(orders, p.house_code, sinceMs),
      earned: paidInPeriod.reduce((sum, o) => sum + authorShare(o.price_uzs, p.rate_pct), 0),
      ratio: viewsRatio(stats.views, average.views),
    };
  });

  const paidMonths = new Map(payouts.map((p) => [p.month.slice(0, 7), p]));
  const months = earningsByMonth(orders, new Map(plans.map((p) => [p.house_code, p.rate_pct]))).map((m) => ({ ...m, payout: paidMonths.get(m.month) ?? null }));
  return { cards, months, submissions };
}

export interface ArchitectRow {
  id: string;
  fullName: string;
  displayName: string;
  joined: boolean;
  active: boolean;
  plans: number[];
  salesThisMonth: number;
  /** Their share of past months' sales not yet marked paid. */
  owed: number;
}

/** The admin's list: who has joined, their plans, this month's sales and what is owed for past months. */
export async function architectsOverview(): Promise<ArchitectRow[]> {
  const [architects, plans, payouts] = await Promise.all([allArchitects(), allPlanAuthors(), allPayouts()]);
  const orders = await ordersFor([...new Set(plans.map((p) => p.house_code))]);
  const thisMonth = tashkentMonth(Date.now());
  return architects.map((a) => {
    const mine = plans.filter((p) => p.architect_id === a.id);
    const months = earningsByMonth(orders, new Map(mine.map((p) => [p.house_code, p.rate_pct])));
    const paid = new Set(payouts.filter((p) => p.architect_id === a.id).map((p) => p.month.slice(0, 7)));
    return {
      id: a.id,
      fullName: a.full_name,
      displayName: a.display_name,
      joined: Boolean(a.customer_id),
      active: a.active,
      plans: mine.map((p) => p.house_code),
      salesThisMonth: months.find((m) => m.month === thisMonth)?.sales ?? 0,
      owed: months.filter((m) => !paid.has(m.month) && m.month < thisMonth).reduce((s, m) => s + m.amount, 0),
    };
  });
}

/** One architect's months of sales for the admin, with what was paid; the current month is marked. */
export async function architectMonths(architectId: string, mine: PlanAuthor[]): Promise<{ months: (AuthorMonth & { current: boolean })[]; otherPayouts: Payout[] }> {
  const [orders, payouts] = await Promise.all([ordersFor(mine.map((p) => p.house_code)), payoutsOf(architectId)]);
  const thisMonth = tashkentMonth(Date.now());
  const paid = new Map(payouts.map((p) => [p.month.slice(0, 7), p]));
  const months = earningsByMonth(orders, new Map(mine.map((p) => [p.house_code, p.rate_pct]))).map((m) => ({ ...m, payout: paid.get(m.month) ?? null, current: m.month === thisMonth }));
  return { months, otherPayouts: payouts.filter((p) => !months.some((m) => m.month === p.month.slice(0, 7))) };
}
