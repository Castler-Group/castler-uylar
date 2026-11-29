import { test } from "node:test";
import assert from "node:assert/strict";
import { CART_MAX, cleanOrderItems, parseCart, withItem, withoutItem } from "./cartRules.ts";

test("junk in storage gives an empty cart", () => {
  assert.deepEqual(parseCart(null), []);
  assert.deepEqual(parseCart("not json"), []);
  assert.deepEqual(parseCart('{"code":1}'), []);
});

test("bad entries are dropped, a missing set becomes Ishchi, one entry per plan", () => {
  const raw = JSON.stringify([
    { code: 106, package: "eskiz" },
    { code: "107" },
    { code: -3 },
    { code: 102 },
    { code: 106, package: "muhandislik" },
    { code: 99, package: "free" },
  ]);
  assert.deepEqual(parseCart(raw), [
    { code: 102, package: "ishchi" },
    { code: 106, package: "muhandislik" },
    { code: 99, package: "ishchi" },
  ]);
});

test("adding a plan already in the cart changes its set in place", () => {
  const items = [{ code: 1, package: "ishchi" }, { code: 2, package: "ishchi" }];
  assert.deepEqual(withItem(items, { code: 1, package: "eskiz" }), [{ code: 1, package: "eskiz" }, { code: 2, package: "ishchi" }]);
  assert.deepEqual(withItem(items, { code: 3, package: "ishchi" }).map((i) => i.code), [1, 2, 3]);
  assert.deepEqual(withoutItem(items, 1), [{ code: 2, package: "ishchi" }]);
});

test("the cart never grows past its limit", () => {
  let items = [];
  for (let code = 1; code <= CART_MAX + 5; code++) items = withItem(items, { code, package: "ishchi" });
  assert.equal(items.length, CART_MAX);
  assert.equal(items[0].code, 6);
});

test("the order API takes only plan numbers and set names from the browser", () => {
  assert.deepEqual(cleanOrderItems([{ code: 106, package: "eskiz", price: 1 }]), [{ code: 106, package: "eskiz" }]);
  assert.deepEqual(cleanOrderItems("x"), []);
});
