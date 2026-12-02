import { test } from "node:test";
import assert from "node:assert/strict";
import { calcStartCode, calcTelegramUrl } from "./calcStart.ts";

// The same pattern the Castler app's bot accepts (lib/uylarCalcRules.ts there).
const BOT_ACCEPTS = /^c1_(\d{2,4})_(10|15|20|25|30)_([mnc])([bg])([pf])([srt])([01])([01])([01])_(\d{1,4})_(\d{1,6})_([ur])$/;

const HOUSE = {
  area: 250, floors: 2, basement: true, style: "neoclassic", walls: "brick", roof: "flat", finish: "turnkey",
  plotSotix: 4, fence: false, paving: false,
};

test("carries every answer and the price", () => {
  assert.equal(calcStartCode(HOUSE, 1_450_300_000, "ru"), "c1_250_20_nbft100_40_1450_r");
  assert.equal(
    calcStartCode({ ...HOUSE, area: 100, floors: 1.5, style: "modern", walls: "gasblock", roof: "pitched", finish: "shell", basement: false, fence: true, paving: true, plotSotix: 15.5 }, 380_000_000, "uz"),
    "c1_100_15_mgps011_155_380_u",
  );
});

test("the bot accepts it at every corner of the calculator", () => {
  for (const floors of [1, 1.5, 2, 2.5, 3])
    for (const [area, plot, total] of [[20, 0.1, 40e6], [2000, 100, 99e9], [137, 7.3, 512_400_000]]) {
      const code = calcStartCode({ ...HOUSE, area, floors, plotSotix: plot }, total, "uz");
      assert.match(code, BOT_ACCEPTS, code);
      assert.ok(code.length <= 64, code);
    }
});

test("odd values are kept inside what the bot accepts", () => {
  const code = calcStartCode({ ...HOUSE, area: 5000, plotSotix: 0.01 }, 100_000, "uz");
  assert.equal(code, "c1_2000_20_nbft100_1_1_u");
});

test("opens @castler_salesbot", () => {
  assert.equal(calcTelegramUrl("castler_salesbot", HOUSE, 1_450_000_000, "uz"), "https://t.me/castler_salesbot?start=c1_250_20_nbft100_40_1450_u");
});
