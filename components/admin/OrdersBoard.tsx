"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addSale, cancelOrder, markPaid } from "@/app/admin/orderActions";
import { prettyPhone } from "@/lib/accountRules";
import { formatNumber } from "@/lib/format";
import { groupDigits, parseNumber } from "@/lib/admin/types";
import { PACKAGE_LABEL_UZ, PACKAGES, packageOf, type PackageId } from "@/lib/packages";

export interface AdminOrder {
  id: string;
  customer_id: string | null;
  phone: string;
  name: string | null;
  house_code: number | null;
  house_name: string | null;
  price_uzs: number | null;
  package: PackageId | null;
  contact_via: "call" | "telegram" | null;
  status: "new" | "paid" | "cancelled";
  comment: string | null;
  source: "site" | "admin";
  created_at: string;
  paid_at: string | null;
  /** Signed in to the cabinet at least once — the bot can write to them. */
  hasAccount: boolean;
}

/** A plan and the price of each of its three sets. */
type Plan = { code: number; name: string; prices: Record<PackageId, number> | null };

const when = (iso: string) =>
  new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tashkent" }).format(new Date(iso));

export function OrdersBoard({ orders, houses }: { orders: AdminOrder[]; houses: Plan[] }) {
  const [tab, setTab] = useState<"new" | "paid" | "cancelled">("new");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const counts = { new: 0, paid: 0, cancelled: 0 };
  for (const o of orders) counts[o.status]++;
  const shown = orders.filter((o) => o.status === tab);
  const tabs: [typeof tab, string][] = [
    ["new", "Yangi so‘rovlar"],
    ["paid", "Sotilganlar"],
    ["cancelled", "Bekor qilinganlar"],
  ];

  return (
    <div className="mt-8 grid gap-6">
      {notice && (
        <p className={`rounded-lg px-4 py-3 text-sm font-bold ${notice.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`} role="status">
          {notice.text}
        </p>
      )}
      <NewSale houses={houses} onDone={setNotice} />

      <div className="overflow-hidden rounded-xl border border-line bg-paper">
        <div className="flex gap-1 overflow-x-auto border-b border-line px-2" role="tablist">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`min-h-12 shrink-0 border-b-[3px] px-3 text-[15px] font-black ${tab === id ? "border-accent text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}
            >
              {label} <span className="font-bold text-ink-soft">{counts[id]}</span>
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="px-6 py-12 text-center text-ink-soft">{tab === "new" ? "Hozircha yangi so‘rov yo‘q." : "Bu yerda hali hech narsa yo‘q."}</p>
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((o) => (
              <OrderRow key={o.id} order={o} houses={houses} onDone={setNotice} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function OrderRow({ order: o, houses, onDone }: { order: AdminOrder; houses: Plan[]; onDone: (n: { ok: boolean; text: string }) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [selling, setSelling] = useState(false);
  const plan = o.house_code ? houses.find((h) => h.code === o.house_code) : undefined;
  const set = packageOf(o.package);
  const [price, setPrice] = useState(groupDigits(String(o.price_uzs ?? plan?.prices?.[set] ?? "")));
  const what = o.house_code ? `№ ${o.house_code}${o.house_name ? ` · ${o.house_name}` : ""}` : "Individual loyiha / kalkulyator";

  const run = (action: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const res = await action();
      onDone({ ok: res.ok, text: res.message ?? (res.ok ? "Saqlandi." : "Bo‘lmadi.") });
      if (res.ok) {
        setSelling(false);
        router.refresh();
      }
    });

  return (
    <li className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:px-5">
      <div className="min-w-0">
        <p className="font-black">{what}</p>
        {o.house_code && <p className="mt-0.5 text-sm font-bold text-gold">📦 {PACKAGE_LABEL_UZ[set]}</p>}
        <p className="mt-1 text-sm">
          {o.name ?? "—"} ·{" "}
          <a href={`tel:${o.phone}`} className="font-bold tabular-nums underline-offset-2 hover:underline">
            {prettyPhone(o.phone)}
          </a>
          {o.contact_via === "telegram" && <span className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-900">Telegramda yozish so‘ragan</span>}
          {o.hasAccount && <span className="ml-2 rounded-full bg-paper-2 px-2 py-0.5 text-xs font-bold text-ink-soft">kabinetga kirgan</span>}
        </p>
        <p className="mt-1 text-xs text-ink-soft tabular-nums">
          {o.status === "paid" && o.paid_at ? `Sotildi: ${when(o.paid_at)}` : when(o.created_at)}
          {o.source === "admin" ? " · admin" : " · sayt"}
          {o.price_uzs ? ` · ${formatNumber(o.price_uzs)} so'm` : ""}
        </p>
        {o.comment && <p className="mt-1 text-sm text-ink-soft">💬 {o.comment}</p>}
      </div>

      {o.status === "new" && (
        <div className="flex flex-wrap items-center gap-2">
          {selling ? (
            <>
              <label className="sr-only" htmlFor={`price-${o.id}`}>Narx, so‘m</label>
              <input
                id={`price-${o.id}`}
                inputMode="numeric"
                className="field-input w-40"
                value={price}
                onChange={(e) => setPrice(groupDigits(e.target.value))}
                placeholder="Narx, so‘m"
              />
              <button type="button" disabled={pending} className="btn bg-accent text-[#21150e] hover:bg-accent-hover" onClick={() => run(() => markPaid(o.id, parseNumber(price)))}>
                {pending ? "Saqlanmoqda…" : "Tasdiqlash"}
              </button>
              <button type="button" className="px-2 text-sm font-bold text-ink-soft" onClick={() => setSelling(false)}>
                Ortga
              </button>
            </>
          ) : (
            <>
              {o.house_code && (
                <button type="button" className="btn bg-accent text-[#21150e] hover:bg-accent-hover" onClick={() => setSelling(true)}>
                  Sotildi
                </button>
              )}
              <button
                type="button"
                disabled={pending}
                className="btn border border-line bg-white text-ink hover:border-ink"
                onClick={() => confirm("Bu so‘rovni yopamizmi?") && run(() => cancelOrder(o.id))}
              >
                Bekor qilish
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

/** A sale that didn't come through the site form: phone, plan, price. */
function NewSale({ houses, onDone }: { houses: Plan[]; onDone: (n: { ok: boolean; text: string }) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [form, setForm] = useState<{ phone: string; name: string; code: string; package: PackageId; price: string }>({ phone: "+998 ", name: "", code: "", package: "ishchi", price: "" });
  const priceFor = (code: string, set: PackageId) => {
    const p = houses.find((h) => String(h.code) === code)?.prices?.[set];
    return p ? groupDigits(String(p)) : "";
  };

  if (!open) {
    return (
      <button type="button" className="btn w-fit border border-ink text-ink hover:bg-ink hover:text-paper" onClick={() => setOpen(true)}>
        + Sotuv qo‘shish
      </button>
    );
  }
  return (
    <form
      className="grid gap-4 rounded-xl border border-line bg-paper p-5 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await addSale({ phone: form.phone, name: form.name, code: Number(form.code), package: form.package, price: parseNumber(form.price) });
          onDone({ ok: res.ok, text: res.message ?? (res.ok ? "Saqlandi." : "Bo‘lmadi.") });
          if (res.ok) {
            setOpen(false);
            setForm({ phone: "+998 ", name: "", code: "", package: "ishchi", price: "" });
            router.refresh();
          }
        });
      }}
    >
      <p className="font-black md:col-span-2">Yangi sotuv — mijoz kabinetga shu telefon raqami bilan kirsa, loyiha uning kabinetida chiqadi.</p>
      <label className="grid gap-1.5 text-sm">
        Telefon
        <input className="field-input" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
      </label>
      <label className="grid gap-1.5 text-sm">
        Ism
        <input className="field-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="grid gap-1.5 text-sm">
        Loyiha
        <select
          className="field-input"
          value={form.code}
          required
          onChange={(e) => setForm({ ...form, code: e.target.value, price: priceFor(e.target.value, form.package) || form.price })}
        >
          <option value="">Tanlang…</option>
          {houses.map((h) => (
            <option key={h.code} value={h.code}>
              № {h.code} · {h.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-sm">
        To‘plam
        <select className="field-input" value={form.package} onChange={(e) => {
          const set = e.target.value as PackageId;
          setForm({ ...form, package: set, price: priceFor(form.code, set) || form.price });
        }}>
          {PACKAGES.map((p) => (
            <option key={p} value={p}>
              {PACKAGE_LABEL_UZ[p]}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-sm">
        Narx, so‘m
        <input className="field-input" inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: groupDigits(e.target.value) })} />
      </label>
      <div className="flex gap-2 md:col-span-2">
        <button type="submit" disabled={pending} className="btn bg-accent text-[#21150e] hover:bg-accent-hover">
          {pending ? "Saqlanmoqda…" : "Sotildi deb saqlash"}
        </button>
        <button type="button" className="btn border border-line bg-white text-ink" onClick={() => setOpen(false)}>
          Ortga
        </button>
      </div>
    </form>
  );
}
