/**
 * Budget levels — the first choice a visitor makes on the site.
 *
 * A house's level is whatever the editor picked in /admin ("Daraja"). When
 * nothing is picked it is worked out from the total area, which tracks the
 * turnkey build budget closely enough to be a sensible default:
 * 1 000 m² and up is about where construction passes $1 million.
 */
type L = { uz: string; ru: string };

export const TIER_IDS = ["premium", "comfort", "budget"] as const;
export type Tier = (typeof TIER_IDS)[number];

/** Total area (m²) from which a house is Premium / Komfort when no level is set by hand. */
export const PREMIUM_FROM_M2 = 1000;
export const COMFORT_FROM_M2 = 600;

export const TIERS: Record<Tier, { label: L; tagline: L; budget: L }> = {
  premium: {
    label: { uz: "Premium", ru: "Премиум" },
    tagline: { uz: "Keng hovli, basseyn va mehmonlar uchun alohida makon", ru: "Простор, бассейн и отдельная зона для гостей" },
    budget: { uz: "Qurilish byudjeti $1 mln dan", ru: "Бюджет строительства от $1 млн" },
  },
  comfort: {
    label: { uz: "Komfort", ru: "Комфорт" },
    tagline: { uz: "Katta oila uchun keng va puxta o'ylangan uylar", ru: "Просторные, продуманные дома для большой семьи" },
    budget: { uz: "O'rta qurilish byudjeti", ru: "Средний бюджет строительства" },
  },
  budget: {
    label: { uz: "Hamyonbop", ru: "Доступные" },
    tagline: { uz: "Ortiqcha xarajatsiz, tejamkor va qulay uylar", ru: "Рациональные и удобные дома без лишних затрат" },
    budget: { uz: "Tejamkor qurilish byudjeti", ru: "Экономный бюджет строительства" },
  },
};

export const isTier = (v: unknown): v is Tier => TIER_IDS.includes(v as Tier);

/** The editor's choice, or the level the area suggests. */
export function tierFor(explicit: unknown, totalArea: number): Tier {
  if (isTier(explicit)) return explicit;
  if (totalArea >= PREMIUM_FROM_M2) return "premium";
  if (totalArea >= COMFORT_FROM_M2) return "comfort";
  return "budget";
}
