import { DocumentsManager, type PlanDocs } from "@/components/admin/DocumentsManager";
import { DOCS_BUCKET } from "@/lib/accountRules";
import { getAdminHouses } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";
import { openSections, packageOf, PACKAGES, type PackageId } from "@/lib/packages";

export const dynamic = "force-dynamic";

const perSet = <T,>(make: () => T) => Object.fromEntries(PACKAGES.map((p) => [p, make()])) as Record<PackageId, T>;

/** «Hujjatlar»: each plan's documents, one folder per set (Eskiz / Ishchi / Muhandislik) — what a buyer downloads from their cabinet. */
export default async function DocumentsPage() {
  await requireAdmin();
  const service = db();
  const houses = (await getAdminHouses()).filter((h) => !h.isSample).sort((a, b) => b.code - a.code);

  const [lists, paid] = service
    ? await Promise.all([
        Promise.all(
          houses.flatMap((h) => PACKAGES.map((set) => service.storage.from(DOCS_BUCKET).list(`${h.code}/${set}`, { limit: 100, sortBy: { column: "name", order: "asc" } }))),
        ),
        service.from("uylar_orders").select("house_code, package").eq("status", "paid"),
      ])
    : [[], null];

  // A buyer of a bigger set waits for the smaller sets' files too.
  const buyers = new Map<number, Record<PackageId, number>>();
  for (const o of (paid?.data ?? []) as { house_code: number | null; package: string | null }[]) {
    if (!o.house_code) continue;
    const row = buyers.get(o.house_code) ?? perSet(() => 0);
    for (const set of openSections([packageOf(o.package)])) row[set]++;
    buyers.set(o.house_code, row);
  }

  const plans: PlanDocs[] = houses.map((h, i) => {
    const files = perSet<{ name: string; size: number }[]>(() => []);
    PACKAGES.forEach((set, j) => {
      files[set] = (lists[i * PACKAGES.length + j]?.data ?? [])
        .filter((f) => f.id && !f.name.startsWith("."))
        .map((f) => ({ name: f.name, size: Number((f.metadata as { size?: number } | null)?.size ?? 0) }));
    });
    return { code: h.code, name: h.name ?? `№ ${h.code}`, buyers: buyers.get(h.code) ?? perSet(() => 0), files };
  });

  return (
    <>
      <h1 className="font-display text-[44px] leading-none">Hujjatlar</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Har bir loyihaning xaridorga beriladigan hujjatlari — uch to‘plam bo‘yicha alohida (PDF, DWG, ZIP). «Ishchi loyiha» xaridori Eskiz fayllarini ham oladi, «Muhandislik» xaridori — hammasini. Boshqalar ko‘ra olmaydi.
      </p>
      {!service ? (
        <p className="mt-8 rounded-xl border border-line bg-paper px-6 py-10 text-ink-soft">Ma’lumotlar bazasi ulanmagan (SUPABASE_URL va SUPABASE_SERVICE_ROLE_KEY).</p>
      ) : (
        <DocumentsManager plans={plans} />
      )}
    </>
  );
}
