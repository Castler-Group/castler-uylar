"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { announceDocuments, deleteDocument, documentUploadUrl } from "@/app/admin/orderActions";
import { formatNumber } from "@/lib/format";

export interface PlanDocs {
  code: number;
  name: string;
  /** How many paid orders this plan has. */
  buyers: number;
  files: { name: string; size: number }[];
}

const size = (bytes: number) => (bytes >= 1_048_576 ? `${formatNumber(Math.round(bytes / 104_857.6) / 10)} MB` : `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`);

/** The browser sends each file straight to storage through a one-time address (no 4.5 MB hosting limit). */
async function uploadOne(code: number, file: File): Promise<string | null> {
  const target = await documentUploadUrl(code, file.name);
  if (!target.ok) return target.message;
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", file);
  const res = await fetch(target.url, { method: "PUT", body, headers: { "x-upsert": "true" } }).catch(() => null);
  if (!res?.ok) return `${file.name}: yuklab bo‘lmadi${res ? ` (${res.status}${res.status === 413 ? " — fayl juda katta" : ""})` : ""}.`;
  return null;
}

export function DocumentsManager({ plans }: { plans: PlanDocs[] }) {
  const [q, setQ] = useState("");
  const t = q.trim().toLowerCase();
  const shown = t ? plans.filter((p) => String(p.code).includes(t) || p.name.toLowerCase().includes(t)) : plans;
  const ready = plans.filter((p) => p.files.length > 0).length;

  return (
    <div className="mt-8 overflow-hidden rounded-xl border border-line bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish: raqam yoki nom" className="field-input md:max-w-sm" />
        <p className="text-sm text-ink-soft">
          Hujjatlari bor: <strong className="text-ink">{ready}</strong> / {plans.length}
        </p>
      </div>
      <ul className="divide-y divide-line">
        {shown.map((p) => (
          <PlanRow key={p.code} plan={p} />
        ))}
      </ul>
    </div>
  );
}

function PlanRow({ plan }: { plan: PlanDocs }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    setNote(null);
    const errors: string[] = [];
    for (const file of Array.from(list)) {
      const error = await uploadOne(plan.code, file);
      if (error) errors.push(error);
    }
    setBusy(false);
    setNote(errors.length ? { ok: false, text: errors.join(" ") } : { ok: true, text: plan.buyers ? "Yuklandi. Xaridorlarga xabar berishni unutmang." : "Yuklandi." });
    router.refresh();
  }

  return (
    <li className="grid gap-3 px-4 py-4 md:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-black">
            № {plan.code} · {plan.name}
          </p>
          <p className="text-xs text-ink-soft">
            {plan.files.length ? `${plan.files.length} ta fayl` : "Hujjat yo‘q"}
            {plan.buyers ? ` · ${plan.buyers} ta xaridor` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {plan.buyers > 0 && plan.files.length > 0 && (
            <button
              type="button"
              disabled={pending}
              className="btn border border-line bg-white text-ink hover:border-ink"
              onClick={() =>
                start(async () => {
                  const res = await announceDocuments(plan.code);
                  setNote({ ok: res.ok, text: res.message ?? "" });
                })
              }
            >
              Xaridorlarga xabar berish
            </button>
          )}
          <label className={`btn cursor-pointer bg-accent text-[#21150e] hover:bg-accent-hover ${busy ? "pointer-events-none opacity-60" : ""}`}>
            {busy ? "Yuklanmoqda…" : "+ Fayl qo‘shish"}
            <input type="file" multiple className="sr-only" accept=".pdf,.dwg,.dxf,.zip,.rar,.7z,.jpg,.jpeg,.png,.xlsx,.docx" onChange={(e) => void onFiles(e.target.files)} />
          </label>
        </div>
      </div>
      {plan.files.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {plan.files.map((f) => (
            <li key={f.name} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="min-w-0 truncate">
                <strong>{f.name}</strong> <span className="text-ink-soft">{size(f.size)}</span>
              </span>
              <button
                type="button"
                disabled={pending}
                className="shrink-0 px-2 font-bold text-red-700 hover:underline"
                onClick={() =>
                  confirm(`«${f.name}» o‘chirilsinmi? Xaridorlar uni endi yuklab ololmaydi.`) &&
                  start(async () => {
                    const res = await deleteDocument(plan.code, f.name);
                    setNote(res.ok ? null : { ok: false, text: res.message });
                    router.refresh();
                  })
                }
              >
                O‘chirish
              </button>
            </li>
          ))}
        </ul>
      )}
      {note && <p className={`text-sm font-bold ${note.ok ? "text-emerald-800" : "text-red-800"}`}>{note.text}</p>}
    </li>
  );
}
