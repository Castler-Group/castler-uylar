/**
 * «Telegramga yuborish» on the building-cost calculator. The whole answer
 * travels in the customers' bot's start link (Telegram allows 64 characters of
 * A–Z a–z 0–9 _ -), so the site stores nothing:
 *
 *   c1_<area m²>_<floors×10>_<style><walls><roof><finish><basement><fence><paving>_<plot sotix×10>_<total mln so‘m>_<u|r>
 *   c1_250_20_nbft100_40_1450_r
 *
 * The Castler app's bot reads it back (lib/uylarCalcRules.ts there), sends the
 * visitor their result, asks for their phone with one tap and tells the
 * founders' «Lidlar» topic. Change the format in both places together.
 */
import type { CostInput } from "./buildCost/engine";

const STYLE = { modern: "m", neoclassic: "n", classic: "c" } as const;
const WALLS = { brick: "b", gasblock: "g" } as const;
const ROOF = { pitched: "p", flat: "f" } as const;
const FINISH = { shell: "s", rough: "r", turnkey: "t" } as const;

const bit = (on: boolean) => (on ? "1" : "0");
const within = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function calcStartCode(input: CostInput, totalUzs: number, locale: "uz" | "ru"): string {
  const area = within(Math.round(input.area), 20, 2000);
  const floors = Math.round(input.floors * 10);
  const flags = `${STYLE[input.style]}${WALLS[input.walls]}${ROOF[input.roof]}${FINISH[input.finish]}${bit(input.basement)}${bit(input.fence)}${bit(input.paving)}`;
  const plot = within(Math.round(input.plotSotix * 10), 1, 1000);
  const mln = within(Math.round(totalUzs / 1e6), 1, 999_999);
  return `c1_${area}_${floors}_${flags}_${plot}_${mln}_${locale === "ru" ? "r" : "u"}`;
}

export const calcTelegramUrl = (bot: string, input: CostInput, totalUzs: number, locale: "uz" | "ru") =>
  `https://t.me/${bot}?start=${calcStartCode(input, totalUzs, locale)}`;
