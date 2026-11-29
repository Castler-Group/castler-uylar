import { DocumentsManager, type PlanDocs } from "@/components/admin/DocumentsManager";
import { DOCS_BUCKET } from "@/lib/accountRules";
import { getAdminHouses } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** «Hujjatlar»: each plan's document set (PDF/DWG) — what a buyer downloads from their cabinet. */
export default async function DocumentsPage() {
  await requireAdmin();
  const service = db();
  const houses = (await getAdminHouses()).filter((h) => !h.isSample).sort((a, b) => b.code - a.code);

  const [lists, paid] = service
    ? await Promise.all([
        Promise.all(houses.map((h) => service.storage.from(DOCS_BUCKET).list(String(h.code), { limit: 100, sortBy: { column: "name", order: "asc" } }))),
        service.from("uylar_orders").select("house_code").eq("status", "paid"),
      ])
    : [[], null];
  const buyers = new Map<number, number>();
  for (const o of (paid?.data ?? []) as { house_code: number | null }[]) if (o.house_code) buyers.set(o.house_code, (buyers.get(o.house_code) ?? 0) + 1);

  const plans: PlanDocs[] = houses.map((h, i) => ({
    code: h.code,
    name: h.name ?? `№ ${h.code}`,
    buyers: buyers.get(h.code) ?? 0,
    files: (lists[i]?.data ?? [])
      .filter((f) => f.id && !f.name.startsWith("."))
      .map((f) => ({ name: f.name, size: Number((f.metadata as { size?: number } | null)?.size ?? 0) })),
  }));

  return (
    <>
      <h1 className="font-display text-[44px] leading-none">Hujjatlar</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Har bir loyihaning xaridorga beriladigan hujjatlari (PDF, DWG, ZIP). Loyihani sotib olgan mijoz ularni o‘z kabinetidan istalgan vaqtda yuklab oladi; boshqalar ko‘ra olmaydi.
      </p>
      {!service ? (
        <p className="mt-8 rounded-xl border border-line bg-paper px-6 py-10 text-ink-soft">Ma’lumotlar bazasi ulanmagan (SUPABASE_URL va SUPABASE_SERVICE_ROLE_KEY).</p>
      ) : (
        <DocumentsManager plans={plans} />
      )}
    </>
  );
}
