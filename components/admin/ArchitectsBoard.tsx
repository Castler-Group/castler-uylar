"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createArchitect } from "@/app/admin/authorActions";
import type { ArchitectRow } from "@/lib/authorPanel";
import { formatNumber } from "@/lib/format";

/** The admin's list of partner architects and the «Yangi arxitektor» form. */
export function ArchitectsBoard({ rows }: { rows: ArchitectRow[] }) {
  return (
    <div className="mt-8 grid gap-6">
      <NewArchitect />
      <div className="overflow-hidden rounded-xl border border-line bg-paper">
        {rows.length === 0 ? (
          <p className="px-6 py-12 text-center text-ink-soft">Hali arxitektor qo‘shilmagan.</p>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/arxitektorlar/${r.id}`} className="grid gap-2 px-4 py-4 hover:bg-paper-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:px-5">
                  <div className="min-w-0">
                    <p className="font-black">
                      {r.fullName}
                      {r.displayName !== r.fullName && <span className="font-bold text-ink-soft"> · saytda «{r.displayName}»</span>}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-2 text-xs font-bold">
                      {r.joined ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-900">kabinetga ulangan</span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-900">taklif yuborilgan, hali ulanmagan</span>
                      )}
                      {!r.active && <span className="rounded-full bg-paper-2 px-2 py-0.5 text-ink-soft">to‘xtatilgan</span>}
                      <span className="rounded-full bg-paper-2 px-2 py-0.5 text-ink-soft">
                        loyihalar: {r.plans.length ? r.plans.map((c) => `№ ${c}`).join(", ") : "—"}
                      </span>
                    </p>
                  </div>
                  <div className="text-sm md:text-right">
                    <p>
                      Bu oy sotuv: <b className="tabular-nums">{r.salesThisMonth}</b>
                    </p>
                    <p className={r.owed ? "font-black text-gold" : "text-ink-soft"}>
                      To‘lanishi kerak: <span className="tabular-nums">{formatNumber(r.owed)} so‘m</span>
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function NewArchitect() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [form, setForm] = useState({ fullName: "", displayName: "", phone: "", note: "" });
  const [result, setResult] = useState<{ ok: boolean; text: string; link?: string; id?: string } | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const save = () =>
    start(async () => {
      const res = await createArchitect(form);
      setResult({ ok: res.ok, text: res.message ?? "", link: res.ok ? res.link : undefined, id: res.ok ? res.id : undefined });
      if (res.ok) {
        setForm({ fullName: "", displayName: "", phone: "", note: "" });
        setOpen(false);
        router.refresh();
      }
    });

  return (
    <div className="grid gap-3">
      {result && (
        <div className={`rounded-lg px-4 py-3 text-sm ${result.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`} role="status">
          <p className="font-bold">{result.text}</p>
          {result.link && <InviteLink link={result.link} />}
          {result.id && (
            <Link href={`/admin/arxitektorlar/${result.id}`} className="mt-2 inline-block font-bold underline underline-offset-4">
              Loyihalarini biriktirish →
            </Link>
          )}
        </div>
      )}
      {open ? (
        <div className="grid gap-4 rounded-xl border border-line bg-paper p-5 md:grid-cols-2">
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Ism-familiya (shartnoma uchun)</span>
            <input className="field-input w-full" value={form.fullName} onChange={set("fullName")} />
          </label>
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Saytda ko‘rinadigan ism</span>
            <input className="field-input w-full" value={form.displayName} onChange={set("displayName")} placeholder="Bo‘sh qolsa — ism-familiya" />
          </label>
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Telefon</span>
            <input className="field-input w-full" inputMode="tel" value={form.phone} onChange={set("phone")} placeholder="+998 90 123 45 67" />
          </label>
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Izoh (faqat jamoa ko‘radi)</span>
            <input className="field-input w-full" value={form.note} onChange={set("note")} />
          </label>
          <div className="flex gap-2 md:col-span-2">
            <button type="button" disabled={pending} onClick={save} className="btn bg-accent text-[#21150e] hover:bg-accent-hover">
              {pending ? "Saqlanmoqda…" : "Qo‘shish va havola olish"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn border border-line bg-white">
              Bekor qilish
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="btn w-fit bg-accent text-[#21150e] hover:bg-accent-hover">
          + Yangi arxitektor
        </button>
      )}
    </div>
  );
}

/** The invite link with a copy button. It is shown only once — a new one can be made on the architect's page. */
export function InviteLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <input readOnly value={link} className="field-input min-w-0 flex-1 bg-white font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
      <button
        type="button"
        className="btn border border-line bg-white"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Nusxalandi ✓" : "Nusxalash"}
      </button>
    </div>
  );
}
