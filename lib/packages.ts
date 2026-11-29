/**
 * The three document sets every plan is sold in (owner, 2026-11-29 — the
 * same scheme as the market leader):
 *
 *   eskiz        «Eskiz loyiha»            plans with sizes, facades, room list
 *   ishchi       «Ishchi loyiha»           + sections, details, structure, specs — the default
 *   muhandislik  «Muhandislik bilan loyiha» + electricity, water, heating, fitting to the plot
 *
 * The plan's own price (priceUzs) is the Ishchi price. Eskiz is 60 % of it and
 * Muhandislik 150 %, rounded to 100 000 so'm — unless the team typed a price of
 * their own for that set in the admin. Pure: used by the page, the cart, the
 * order API and the admin alike, so the browser never decides a price.
 */

export const PACKAGES = ["eskiz", "ishchi", "muhandislik"] as const;
export type PackageId = (typeof PACKAGES)[number];

/** The one shown first and in the catalogue. */
export const DEFAULT_PACKAGE: PackageId = "ishchi";

export const PACKAGE_RATIO: Record<PackageId, number> = { eskiz: 0.6, ishchi: 1, muhandislik: 1.5 };

/** Each set includes everything in the smaller ones: 1 ⊂ 2 ⊂ 3. */
export const PACKAGE_RANK: Record<PackageId, number> = { eskiz: 1, ishchi: 2, muhandislik: 3 };

export const isPackage = (v: unknown): v is PackageId => typeof v === "string" && (PACKAGES as readonly string[]).includes(v);

/** Old orders (before the sets existed) were sold at the plan's price — the Ishchi set. */
export const packageOf = (v: unknown): PackageId => (isPackage(v) ? v : DEFAULT_PACKAGE);

const round100k = (n: number) => Math.round(n / 100_000) * 100_000;

export interface PricedPlan {
  priceUzs: number;
  oldPriceUzs?: number;
  /** The team's own price for a set, when they don't want the rule. */
  eskizPriceUzs?: number;
  muhandislikPriceUzs?: number;
}

export interface PackagePrice {
  id: PackageId;
  price: number;
  /** Crossed out next to it (the plan's old price on the same rule), when it is higher. */
  oldPrice?: number;
}

export function packagePrice(plan: PricedPlan, id: PackageId): number {
  if (id === "ishchi") return plan.priceUzs;
  const own = id === "eskiz" ? plan.eskizPriceUzs : plan.muhandislikPriceUzs;
  return own != null && own > 0 ? own : round100k(plan.priceUzs * PACKAGE_RATIO[id]);
}

export function packagePrices(plan: PricedPlan): PackagePrice[] {
  return PACKAGES.map((id) => {
    const price = packagePrice(plan, id);
    const old = plan.oldPriceUzs ? (id === "ishchi" ? plan.oldPriceUzs : round100k(plan.oldPriceUzs * PACKAGE_RATIO[id])) : undefined;
    return { id, price, ...(old && old > price ? { oldPrice: old } : {}) };
  });
}

/** Which document folders a buyer of these sets may open: a bigger set opens the smaller sets' folders too. */
export function openSections(bought: PackageId[]): PackageId[] {
  const top = Math.max(0, ...bought.map((p) => PACKAGE_RANK[p]));
  return PACKAGES.filter((p) => PACKAGE_RANK[p] <= top);
}

/** Uzbek labels for the admin and the founders' Telegram lines. */
export const PACKAGE_LABEL_UZ: Record<PackageId, string> = {
  eskiz: "Eskiz loyiha",
  ishchi: "Ishchi loyiha",
  muhandislik: "Muhandislik bilan loyiha",
};

export const PACKAGE_LABEL_RU: Record<PackageId, string> = {
  eskiz: "Эскизный проект",
  ishchi: "Рабочий проект",
  muhandislik: "Проект с инженерией",
};
