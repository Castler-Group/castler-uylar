"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { announceDocuments, deleteDocument, documentUploadUrl } from "@/app/admin/orderActions";
import { formatNumber } from "@/lib/format";
import { PACKAGE_LABEL_UZ, PACKAGES, type PackageId } from "@/lib/packages";

type DocFile = { name: string; size: number };

export interface PlanDocs {
  code: number;
  name: string;
  /** Per set: how many paid orders may open it (a bigger set opens the smaller sets too). */
  buyers: Record<PackageId, number>;
  files: Record<PackageId, DocFile[]>;
}

const size = (bytes: number) => (bytes >= 1_048_576 ? `${formatNumber(Math.round(bytes / 104_857.6) / 10)} MB` : `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`);

/** What goes into each set's folder — a reminder for whoever uploads. */
const HINT: Record<PackageId, string> = {
  eskiz: "Qavat rejalari o‘lchamlari bilan, fasadlar, 3D-rasmlar, xonalar ro‘yxati",
  ishchi: "Qirqimlar, arxitektura tugunlari, konstruktiv (poydevor, orayopma, tom), spetsifikatsiya",
  muhandislik: "Elektr, suv, kanalizatsiya, isitish chizmalari",
};

/** The browser sends each file straight to storage through a one-time address (no 4.5 MB hosting limit). */
async function uploadOne(code: number, set: PackageId, file: File): Promise<string | null> {
  const target = await documentUploadUrl(code, set, file.name);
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
  const count = (set: PackageId) => plans.filter((p) => p.files[set].length > 0).length;
  const waiting = plans.reduce((n, p) => n + PACKAGES.filter((s) => p.buyers[s] > 0 && p.files[s].length === 0).length, 0);

  return (
    <div className="mt-8 grid gap-4">
      {waiting > 0 && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-bold text-red-800" role="status">
          ⚠️ {waiting} ta to‘plam sotilgan, lekin fayllari hali yuklanmagan — xaridor kutmoqda. Quyida qizil bilan belgilangan.
        </p>
      )}
      <div className="overflow-hidden rounded-xl border border-line bg-paper">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish: raqam yoki nom" className="field-input md:max-w-sm" />
          <p className="text-sm text-ink-soft">
            Fayllari bor: {PACKAGES.map((s) => `${PACKAGE_LABEL_UZ[s].split(" ")[0]} ${count(s)}`).join(" · ")} (jami {plans.length} ta loyiha)
          </p>
        </div>
        <ul className="divide-y divide-line">
          {shown.map((p) => (
            <li key={p.code} className="grid gap-3 px-4 py-4 md:px-5">
              <p className="font-black">
                № {p.code} · {p.name}
              </p>
              <div className="grid gap-3 lg:grid-cols-3">
                {PACKAGES.map((set) => (
                  <SetBox key={set} code={p.code} set={set} files={p.files[set]} buyers={p.buyers[set]} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SetBox({ code, set, files, buyers }: { code: number; set: PackageId; files: DocFile[]; buyers: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const missing = buyers > 0 && files.length === 0;

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    setNote(null);
    const errors: string[] = [];
    for (const file of Array.from(list)) {
      const error = await uploadOne(code, set, file);
      if (error) errors.push(error);
    }
    setBusy(false);
    setNote(errors.length ? { ok: false, text: errors.join(" ") } : { ok: true, text: buyers ? "Yuklandi. Xaridorlarga xabar berishni unutmang." : "Yuklandi." });
    router.refresh();
  }

  return (
    <div className={`grid content-start gap-2 rounded-lg border p-3 ${missing ? "border-red-300 bg-red-50/60" : "border-line"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-black">{PACKAGE_LABEL_UZ[set]}</p>
          <p className="text-xs text-ink-soft">
            {files.length ? `${files.length} ta fayl` : "Fayl yo‘q"}
            {buyers ? ` · ${buyers} ta xaridor` : ""}
          </p>
        </div>
        <label className={`btn shrink-0 cursor-pointer bg-accent px-3 py-1.5 text-sm text-[#21150e] hover:bg-accent-hover ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? "Yuklanmoqda…" : "+ Fayl"}
          <input type="file" multiple className="sr-only" accept=".pdf,.dwg,.dxf,.zip,.rar,.7z,.jpg,.jpeg,.png,.xlsx,.docx" onChange={(e) => void onFiles(e.target.files)} />
        </label>
      </div>
      <p className="text-xs text-ink-soft">{HINT[set]}</p>
      {files.length > 0 && (
        <ul className="divide-y divide-line rounded-md border border-line bg-paper">
          {files.map((f) => (
            <li key={f.name} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-sm">
              <span className="min-w-0 truncate" title={f.name}>
                <strong>{f.name}</strong> <span className="text-ink-soft">{size(f.size)}</span>
              </span>
              <button
                type="button"
                disabled={pending}
                className="shrink-0 px-1 text-xs font-bold text-red-700 hover:underline"
                onClick={() =>
                  confirm(`«${f.name}» o‘chirilsinmi? Xaridorlar uni endi yuklab ololmaydi.`) &&
                  start(async () => {
                    const res = await deleteDocument(code, set, f.name);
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
      {buyers > 0 && files.length > 0 && (
        <button
          type="button"
          disabled={pending}
          className="btn w-fit border border-line bg-white px-3 py-1.5 text-sm text-ink hover:border-ink"
          onClick={() =>
            start(async () => {
              const res = await announceDocuments(code, set);
              setNote({ ok: res.ok, text: res.message ?? "" });
            })
          }
        >
          Xaridorlarga xabar berish
        </button>
      )}
      {note && <p className={`text-sm font-bold ${note.ok ? "text-emerald-800" : "text-red-800"}`}>{note.text}</p>}
    </div>
  );
}
