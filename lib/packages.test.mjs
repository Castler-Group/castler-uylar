// Run: node --test lib/*.test.mjs   (Node 24 reads the .ts files directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { openSections, packageOf, packagePrice, packagePrices } from "./packages.ts";

test("today's price is Ishchi; Eskiz 60 %, Muhandislik 150 %, rounded to 100 000", () => {
  const plan = { priceUzs: 7_500_000 };
  assert.deepEqual(
    packagePrices(plan).map((p) => p.price),
    [4_500_000, 7_500_000, 11_300_000],
  );
  // №102: 9.2 mln → 5.5 / 9.2 / 13.8
  assert.deepEqual(packagePrices({ priceUzs: 9_200_000 }).map((p) => p.price), [5_500_000, 9_200_000, 13_800_000]);
});

test("the team's own price for a set wins over the rule", () => {
  const plan = { priceUzs: 7_500_000, eskizPriceUzs: 4_000_000, muhandislikPriceUzs: 12_000_000 };
  assert.equal(packagePrice(plan, "eskiz"), 4_000_000);
  assert.equal(packagePrice(plan, "ishchi"), 7_500_000);
  assert.equal(packagePrice(plan, "muhandislik"), 12_000_000);
  // 0 or empty means "use the rule"
  assert.equal(packagePrice({ priceUzs: 7_500_000, eskizPriceUzs: 0 }, "eskiz"), 4_500_000);
});

test("old prices follow the same rule and only show when higher", () => {
  const [eskiz, ishchi, full] = packagePrices({ priceUzs: 7_500_000, oldPriceUzs: 10_500_000 });
  assert.equal(eskiz.oldPrice, 6_300_000);
  assert.equal(ishchi.oldPrice, 10_500_000);
  assert.equal(full.oldPrice, 15_800_000);
  // A hand-set Eskiz price above the old-price rule shows no crossed-out price.
  const [own] = packagePrices({ priceUzs: 7_500_000, oldPriceUzs: 10_500_000, eskizPriceUzs: 7_000_000 });
  assert.equal(own.oldPrice, undefined);
  assert.equal(packagePrices({ priceUzs: 7_500_000 })[1].oldPrice, undefined);
});

test("a bigger set opens the smaller sets' documents", () => {
  assert.deepEqual(openSections(["eskiz"]), ["eskiz"]);
  assert.deepEqual(openSections(["ishchi"]), ["eskiz", "ishchi"]);
  assert.deepEqual(openSections(["eskiz", "muhandislik"]), ["eskiz", "ishchi", "muhandislik"]);
  assert.deepEqual(openSections([]), []);
});

test("orders from before the sets count as Ishchi", () => {
  assert.equal(packageOf(null), "ishchi");
  assert.equal(packageOf("eskiz"), "eskiz");
  assert.equal(packageOf("bogus"), "ishchi");
});
