// Run: node --test lib/*.test.mjs   (Node 24 reads the .ts files directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  authorShare,
  catalogueAverage,
  dailyViews,
  earningsByMonth,
  orderCounts,
  planCodeOf,
  planStats,
  tashkentDay,
  viewsRatio,
} from "./authorStats.ts";

const ev = (over) => ({ at: "2026-12-03T08:00:00Z", type: "view", path: "/uz/loyihalar/112-ravoqli-uy", session: "s1", visitor: "v1", seconds: null, scroll: null, label: null, ...over });

test("plan pages are read in both languages; other pages are not plans", () => {
  assert.equal(planCodeOf("/uz/loyihalar/112-ravoqli-uy"), 112);
  assert.equal(planCodeOf("/ru/loyihalar/98-bezakli-fasadli-uy-proekt"), 98);
  assert.equal(planCodeOf("/uz/loyihalar/7"), 7);
  assert.equal(planCodeOf("/uz/loyihalar"), null);
  assert.equal(planCodeOf("/uz/1-qavatli-uy-loyihalari"), null);
  assert.equal(planCodeOf("/uz/savat"), null);
});

test("views, people, typical time and scroll per plan", () => {
  const events = [
    ev({ session: "a", visitor: "p1" }),
    ev({ session: "a", visitor: "p1", path: "/ru/loyihalar/112-x" }), // same person, Russian page
    ev({ session: "b", visitor: "p2" }),
    // visit a: left twice (tab hidden and back) → 40 + 20 = 60 s, deepest 80 %
    ev({ type: "leave", session: "a", visitor: "p1", seconds: 40, scroll: 50 }),
    ev({ type: "leave", session: "a", visitor: "p1", seconds: 20, scroll: 80 }),
    ev({ type: "leave", session: "b", visitor: "p2", seconds: 10, scroll: 30 }),
    ev({ type: "leave", session: "c", visitor: "p3", seconds: 200, scroll: 100 }),
    ev({ path: "/uz/loyihalar/93-x", visitor: "p9" }), // another plan
  ];
  const s = planStats(events, [112], 0).get(112);
  assert.equal(s.views, 3);
  assert.equal(s.people, 2);
  assert.equal(s.medianSeconds, 60); // 10, 60, 200
  assert.equal(s.medianScroll, 80); // 30, 80, 100
});

test("only events since the start of the period count", () => {
  const events = [ev({ at: "2026-11-20T10:00:00Z" }), ev({ at: "2026-12-03T10:00:00Z" })];
  assert.equal(planStats(events, [112], Date.parse("2026-12-01T00:00:00Z")).get(112).views, 1);
});

test("photo buttons and cart adds are counted, each add once", () => {
  const events = [
    ev({ type: "click", label: "Keyingi rasm" }),
    ev({ type: "click", label: "Следующее фото", path: "/ru/loyihalar/112-x" }),
    ev({ type: "click", label: "Rasmni kattalashtirish" }),
    ev({ type: "click", label: "Uy loyihalari rasmlari" }), // a link, not the gallery
    // the plan page: the button's own event counts, the ordinary click on it doesn't
    ev({ type: "click", label: "Savatga №112 ishchi" }),
    ev({ type: "click", label: "Savatga" }),
    ev({ type: "click", label: "Sotib olish №112 eskiz" }),
    // a catalogue card, in Russian: again only the button's own event
    ev({ type: "click", label: "Savatga №112 (katalog)", path: "/ru/loyihalar" }),
    ev({ type: "click", label: "Добавить проект № 112 в корзину", path: "/ru/loyihalar" }),
    ev({ type: "click", label: "№ 112 savatda — savatni ochish", path: "/uz/loyihalar" }),
    ev({ type: "click", label: "Savatga №93 (katalog)", path: "/uz/loyihalar" }), // another plan
  ];
  const s = planStats(events, [112], 0).get(112);
  assert.equal(s.photoClicks, 3);
  assert.equal(s.cartAdds, 3);
});

test("a plan nobody opened yet has zeros, not gaps", () => {
  const s = planStats([], [120], 0).get(120);
  assert.deepEqual(s, { code: 120, views: 0, people: 0, medianSeconds: null, medianScroll: null, photoClicks: 0, cartAdds: 0 });
});

test("daily views fall on Tashkent days, oldest first", () => {
  const now = Date.parse("2026-12-04T10:00:00Z");
  const events = [
    ev({ at: "2026-12-03T20:30:00Z" }), // 01:30 on 4 Dec in Tashkent
    ev({ at: "2026-12-03T18:00:00Z" }), // 23:00 on 3 Dec in Tashkent
    ev({ at: "2026-12-04T05:00:00Z" }),
    ev({ at: "2026-12-04T05:00:00Z", path: "/uz/loyihalar/93-x" }),
  ];
  const days = dailyViews(events, 112, now, 3);
  assert.deepEqual(days, [
    { day: "2026-12-02", views: 0 },
    { day: "2026-12-03", views: 1 },
    { day: "2026-12-04", views: 2 },
  ]);
  assert.equal(tashkentDay(Date.parse("2026-12-03T19:00:00Z")), "2026-12-04");
});

test("comparison with the average plan", () => {
  const all = planStats([ev({}), ev({}), ev({}), ev({ path: "/uz/loyihalar/93-x" })], [112, 93], 0);
  const avg = catalogueAverage(all);
  assert.equal(avg.views, 2);
  assert.equal(viewsRatio(3, avg.views), 1.5);
  assert.equal(viewsRatio(3, 0), null);
});

const order = (over) => ({ house_code: 112, price_uzs: 10_000_000, status: "paid", created_at: "2026-12-01T08:00:00Z", paid_at: "2026-12-02T08:00:00Z", ...over });

test("requests and sales in the period", () => {
  const orders = [
    order({}),
    order({ status: "new", paid_at: null }),
    order({ status: "cancelled", paid_at: null }),
    order({ house_code: 93 }),
    order({ created_at: "2026-11-01T08:00:00Z", paid_at: "2026-11-02T08:00:00Z" }),
  ];
  assert.deepEqual(orderCounts(orders, 112, Date.parse("2026-12-01T00:00:00Z")), { requests: 3, sold: 1 });
});

test("the author's share: 40 % or 30 %, whole so'm", () => {
  assert.equal(authorShare(9_800_000, 40), 3_920_000);
  assert.equal(authorShare(9_800_000, 30), 2_940_000);
  assert.equal(authorShare(null, 40), 0);
  assert.equal(authorShare(7_777_777, 30), 2_333_333);
});

test("earnings by month of the sale: paid only, the plan's own share, Tashkent month, newest first", () => {
  const rates = new Map([[112, 40], [120, 30]]);
  const orders = [
    order({}), // Dec, 40 % of 10 mln
    order({ house_code: 120, price_uzs: 20_000_000 }), // Dec, 30 % of 20 mln
    order({ paid_at: "2026-11-30T20:00:00Z" }), // 01:00 on 1 Dec in Tashkent → December
    order({ paid_at: "2026-11-15T08:00:00Z" }), // November
    order({ status: "new", paid_at: null }),
    order({ status: "cancelled", paid_at: null }),
    order({ house_code: 93 }), // not theirs
  ];
  assert.deepEqual(earningsByMonth(orders, rates), [
    { month: "2026-12", sales: 3, amount: 4_000_000 + 6_000_000 + 4_000_000 },
    { month: "2026-11", sales: 1, amount: 4_000_000 },
  ]);
});
