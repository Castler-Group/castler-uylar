"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  addSubmission,
  assignPlan,
  deleteSubmission,
  markPayout,
  regenerateInvite,
  removePayout,
  removePlan,
  updateArchitect,
  updateSubmission,
} from "@/app/admin/authorActions";
import { Section } from "@/components/admin/fields";
import { InviteLink } from "@/components/admin/ArchitectsBoard";
import { groupDigits, parseNumber } from "@/lib/admin/types";
import type { Payout, Submission, SubmissionStatus } from "@/lib/authors";
import { formatNumber } from "@/lib/format";

type Notice = { ok: boolean; text: string; link?: string } | null;
type ActionResult = { ok: boolean; message?: string; link?: string };

const STATUS_LABEL: Record<SubmissionStatus, string> = {
  sent: "Yuborildi",
  reviewing: "Ko‘rib chiqilmoqda",
  changes: "Tuzatish kerak",
  accepted: "Qabul qilindi",
  rejected: "Rad etildi",
  listed: "Katalogda",
};
const MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const today = () => new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);
const day = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");

/** One partner architect in the admin: details and invite, plans, submissions, payouts. */
export function ArchitectDetail({
  architect,
  plans,
  choices,
  submissions,
  months,
  otherPayouts,
}: {
  architect: { id: string; fullName: string; displayName: string; phone: string; note: string; active: boolean; joined: boolean; linkedAt: string | null };
  plans: { code: number; name: string; ratePct: number; acceptedOn: string }[];
  choices: { code: number; name: string }[];
  submissions: Submission[];
  months: { month: string; sales: number; amount: number; payout: Payout | null; current: boolean }[];
  otherPayouts: Payout[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<Notice>(null);
  const run = (action: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      const res = await action();
      setNotice({ ok: res.ok, text: res.message ?? (res.ok ? "Saqlandi." : "Bo‘lmadi."), link: res.link });
      if (res.ok) {
        after?.();
        router.refresh();
      }
    });
  const id = architect.id;

  // Details
  const [info, setInfo] = useState({ displayName: architect.displayName, phone: architect.phone, note: architect.note, active: architect.active });
  // A new plan
  const free = choices.filter((c) => !plans.some((p) => p.code === c.code));
  const [plan, setPlan] = useState({ code: free[0]?.code ?? 0, rate: 40, acceptedOn: today() });
  // A new submission
  const [sub, setSub] = useState({ title: "", sentOn: today() });

  return (
    <div className="mt-6 grid gap-6">
      {notice && (
        <div className={`rounded-lg px-4 py-3 text-sm ${notice.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`} role="status">
          <p className="font-bold">{notice.text}</p>
          {notice.link && <InviteLink link={notice.link} />}
        </div>
      )}

      <Section title="Ma’lumotlar" hint="Saytda ko‘rinadigan ism loyiha sahifasida «Muallif: …» bo‘lib chiqadi.">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Saytda ko‘rinadigan ism</span>
            <input className="field-input w-full" value={info.displayName} onChange={(e) => setInfo({ ...info, displayName: e.target.value })} />
          </label>
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Telefon</span>
            <input className="field-input w-full" inputMode="tel" value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} />
          </label>
          <label className="block md:col-span-2">
            <span className="label-caps mb-2 block text-ink-soft">Izoh (faqat jamoa ko‘radi)</span>
            <input className="field-input w-full" value={info.note} onChange={(e) => setInfo({ ...info, note: e.target.value })} />
          </label>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={info.active} onChange={(e) => setInfo({ ...info, active: e.target.checked })} />
            Faol (o‘chirilsa — kabinet yopiladi, saytda muallif nomi ko‘rinmaydi)
          </label>
          <div className="md:col-span-2">
            <button type="button" disabled={pending} className="btn bg-accent text-[#21150e] hover:bg-accent-hover" onClick={() => run(() => updateArchitect(id, info))}>
              Saqlash
            </button>
          </div>
        </div>
        <div className="mt-6 border-t border-dashed border-line pt-4 text-sm">
          {architect.joined ? (
            <p>
              ✅ Kabinetga ulangan{architect.linkedAt ? `: ${day(architect.linkedAt)}` : ""}. Arxitektor uylar.castler.uz → Kabinet → «Muallif kabineti» orqali kiradi.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p>Hali ulanmagan. Havola yo‘qolgan bo‘lsa, yangisini oling — eskisi ishlamay qoladi.</p>
              <button type="button" disabled={pending} className="btn border border-line bg-white" onClick={() => run(() => regenerateInvite(id))}>
                Yangi havola
              </button>
            </div>
          )}
        </div>
      </Section>

      <Section title="Loyihalari" hint="Katalogdagi loyihani shu muallifga biriktiring. Bir loyihaning bitta muallifi bo‘ladi.">
        {plans.length === 0 ? (
          <p className="text-ink-soft">Hali loyiha biriktirilmagan.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {plans.map((p) => (
              <li key={p.code} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <p>
                  <b>№ {p.code}</b> · {p.name} · <b>{p.ratePct} %</b> · qabul qilingan: {day(p.acceptedOn)}
                </p>
                <button type="button" disabled={pending} className="text-sm font-bold text-red-700 underline-offset-4 hover:underline" onClick={() => run(() => removePlan(id, p.code))}>
                  Olib tashlash
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_140px_170px_auto] md:items-end">
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Loyiha</span>
            <select className="field-input w-full" value={plan.code} onChange={(e) => setPlan({ ...plan, code: Number(e.target.value) })}>
              {free.length === 0 && <option value={0}>Bo‘sh loyiha yo‘q</option>}
              {free.map((c) => (
                <option key={c.code} value={c.code}>
                  № {c.code} · {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Ulush</span>
            <select className="field-input w-full" value={plan.rate} onChange={(e) => setPlan({ ...plan, rate: Number(e.target.value) })}>
              <option value={40}>40 %</option>
              <option value={30}>30 % (qayta ishlangan)</option>
            </select>
          </label>
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Qabul sanasi</span>
            <input type="date" className="field-input w-full" value={plan.acceptedOn} onChange={(e) => setPlan({ ...plan, acceptedOn: e.target.value })} />
          </label>
          <button type="button" disabled={pending || !plan.code} className="btn bg-accent text-[#21150e] hover:bg-accent-hover" onClick={() => run(() => assignPlan(id, plan.code, plan.rate, plan.acceptedOn))}>
            Biriktirish
          </button>
        </div>
      </Section>

      <Section title="Yuborgan loyihalari" hint="Arxitektor Telegramda yuborgan loyihalar. Holatni o‘zgartirsangiz, u kabinetida ko‘radi.">
        {submissions.length === 0 ? (
          <p className="text-ink-soft">Hali loyiha yuborilmagan.</p>
        ) : (
          <ul className="grid gap-3">
            {submissions.map((s) => (
              <SubmissionRow key={s.id} s={s} pending={pending} onSave={(input) => run(() => updateSubmission(id, s.id, input))} onDelete={() => run(() => deleteSubmission(id, s.id))} />
            ))}
          </ul>
        )}
        <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_170px_auto] md:items-end">
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Loyiha nomi</span>
            <input className="field-input w-full" value={sub.title} onChange={(e) => setSub({ ...sub, title: e.target.value })} placeholder="Masalan: 2 qavatli hovli uy, 10×12" />
          </label>
          <label className="block">
            <span className="label-caps mb-2 block text-ink-soft">Yuborilgan sana</span>
            <input type="date" className="field-input w-full" value={sub.sentOn} onChange={(e) => setSub({ ...sub, sentOn: e.target.value })} />
          </label>
          <button type="button" disabled={pending} className="btn bg-accent text-[#21150e] hover:bg-accent-hover" onClick={() => run(() => addSubmission(id, sub.title, sub.sentOn), () => setSub({ title: "", sentOn: today() }))}>
            Qo‘shish
          </button>
        </div>
      </Section>

      <Section title="To‘lovlar" hint="Har oy: shu oyda sotilgan loyihalari bo‘yicha ulushi. Pulni o‘tkazgach, «To‘landi»ni bosing — u kabinetida ko‘radi.">
        {months.length === 0 && otherPayouts.length === 0 ? (
          <p className="text-ink-soft">Hali sotuv yo‘q.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {months.map((m) => (
              <PayoutRow key={m.month} m={m} pending={pending} onPay={(amount, paidOn) => run(() => markPayout(id, m.month, amount, paidOn, ""))} onUndo={(pid) => run(() => removePayout(id, pid))} />
            ))}
            {otherPayouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <p>
                  {monthLabel(p.month.slice(0, 7))} · to‘langan {formatNumber(p.amount_uzs)} so‘m · {day(p.paid_on)} (bu oyda sotuv yo‘q)
                </p>
                <button type="button" disabled={pending} className="font-bold text-red-700" onClick={() => run(() => removePayout(id, p.id))}>
                  O‘chirish
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function SubmissionRow({ s, pending, onSave, onDelete }: { s: Submission; pending: boolean; onSave: (input: { status: SubmissionStatus; note: string; houseCode: number | null }) => void; onDelete: () => void }) {
  const [status, setStatus] = useState<SubmissionStatus>(s.status);
  const [note, setNote] = useState(s.note ?? "");
  const [code, setCode] = useState(s.house_code ? String(s.house_code) : "");
  return (
    <li className="grid gap-3 rounded-lg border border-line p-4 md:grid-cols-[minmax(0,1fr)_200px_110px_auto] md:items-end">
      <div className="min-w-0 md:col-span-4">
        <p className="font-black">{s.title}</p>
        <p className="text-xs text-ink-soft">Yuborilgan: {day(s.sent_on)}</p>
      </div>
      <label className="block">
        <span className="label-caps mb-2 block text-ink-soft">Izoh (muallif ko‘radi)</span>
        <input className="field-input w-full" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label className="block">
        <span className="label-caps mb-2 block text-ink-soft">Holat</span>
        <select className="field-input w-full" value={status} onChange={(e) => setStatus(e.target.value as SubmissionStatus)}>
          {(Object.keys(STATUS_LABEL) as SubmissionStatus[]).map((k) => (
            <option key={k} value={k}>
              {STATUS_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="label-caps mb-2 block text-ink-soft">Katalogda №</span>
        <input className="field-input w-full" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
      </label>
      <div className="flex gap-2">
        <button type="button" disabled={pending} className="btn bg-accent text-[#21150e] hover:bg-accent-hover" onClick={() => onSave({ status, note, houseCode: code ? Number(code) : null })}>
          Saqlash
        </button>
        <button type="button" disabled={pending} className="btn border border-line bg-white text-red-700" onClick={onDelete}>
          O‘chirish
        </button>
      </div>
    </li>
  );
}

function PayoutRow({
  m,
  pending,
  onPay,
  onUndo,
}: {
  m: { month: string; sales: number; amount: number; payout: Payout | null; current: boolean };
  pending: boolean;
  onPay: (amount: number, paidOn: string) => void;
  onUndo: (payoutId: string) => void;
}) {
  const [amount, setAmount] = useState(groupDigits(String(m.payout?.amount_uzs ?? m.amount)));
  const [paidOn, setPaidOn] = useState(today());
  return (
    <li className="grid gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <p className="text-sm">
        <b>{monthLabel(m.month)}</b> · sotuv: {m.sales} · ulushi: <b className="tabular-nums">{formatNumber(m.amount)} so‘m</b>
        {m.current && <span className="ml-2 text-xs text-ink-soft">(oy hali tugamagan)</span>}
      </p>
      {m.payout ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900">
            To‘landi: {formatNumber(m.payout.amount_uzs)} so‘m · {day(m.payout.paid_on)}
          </span>
          <button type="button" disabled={pending} className="font-bold text-red-700" onClick={() => onUndo(m.payout!.id)}>
            Bekor qilish
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Summa, so‘m" className="field-input w-36" inputMode="numeric" value={amount} onChange={(e) => setAmount(groupDigits(e.target.value))} />
          <input aria-label="To‘langan sana" type="date" className="field-input w-40" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
          <button type="button" disabled={pending} className="btn bg-accent text-[#21150e] hover:bg-accent-hover" onClick={() => onPay(parseNumber(amount) ?? 0, paidOn)}>
            To‘landi
          </button>
        </div>
      )}
    </li>
  );
}
