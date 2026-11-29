import { test } from "node:test";
import assert from "node:assert/strict";
import { applyFilters, filtersToQuery, parseFilters, priceRange, usefulLimits } from "./filters.ts";

const house = (code, priceUzs, totalArea, plotSotix) => ({ code, priceUzs, totalArea, plotSotix, floors: 1, bedrooms: 3, name: "", style: undefined });

test("price buttons read as million so'm, one side may be open", () => {
  assert.deepEqual(priceRange("7-10"), [7_000_000, 10_000_000]);
  assert.deepEqual(priceRange("-7"), [undefined, 7_000_000]);
  assert.deepEqual(priceRange("15-"), [15_000_000, undefined]);
  assert.equal(priceRange("-"), null);
  assert.equal(priceRange("abc"), null);
});

test("the price filter uses the card price and survives the address bar", () => {
  const list = [house(1, 4_800_000, 300, 3), house(2, 7_500_000, 500, 5), house(3, 16_800_000, 1800, 18)];
  const f = parseFilters(new URLSearchParams("narx=7-10"));
  assert.deepEqual(applyFilters(list, f).map((h) => h.code), [2]);
  assert.equal(filtersToQuery(f), "narx=7-10");
  assert.equal(parseFilters(new URLSearchParams("narx=nonsense")).narx, undefined);
});

test("only 'up to' buttons that change the result are shown", () => {
  const plots = [2, 2, 3, 4, 4, 5, 6, 18];
  const count = (limit) => plots.filter((p) => p <= limit).length;
  assert.deepEqual(usefulLimits([2, 3, 4, 5, 6, 8, 10, 15, 20], count, plots.length), [2, 3, 4, 5, 6, 20]);
  assert.deepEqual(usefulLimits([1], count, plots.length), []);
});
