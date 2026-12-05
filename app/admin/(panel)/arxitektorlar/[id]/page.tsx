import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchitectDetail } from "@/components/admin/ArchitectDetail";
import { getAdminHouses } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/admin/session";
import { architectMonths } from "@/lib/authorPanel";
import { allPlanAuthors, architectById, submissionsOf } from "@/lib/authors";

export const dynamic = "force-dynamic";

/** One partner architect: their details and invite, their plans and share, the projects they've sent, payouts. */
export default async function ArchitectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const architect = await architectById(id);
  if (!architect) notFound();

  const [houses, planAuthors, submissions] = await Promise.all([getAdminHouses(), allPlanAuthors(), submissionsOf(id)]);
  const mine = planAuthors.filter((p) => p.architect_id === id);
  const takenByOthers = new Set(planAuthors.filter((p) => p.architect_id !== id).map((p) => p.house_code));
  const { months, otherPayouts } = await architectMonths(id, mine);
  const names = new Map(houses.map((h) => [h.code, h.name ?? `№ ${h.code}`]));

  return (
    <>
      <Link href="/admin/arxitektorlar" className="text-sm font-bold text-ink-soft hover:text-ink">
        ← Arxitektorlar
      </Link>
      <h1 className="mt-2 font-display text-[40px] leading-none">{architect.full_name}</h1>
      <ArchitectDetail
        architect={{
          id: architect.id,
          fullName: architect.full_name,
          displayName: architect.display_name,
          phone: architect.phone ?? "",
          note: architect.note ?? "",
          active: architect.active,
          joined: Boolean(architect.customer_id),
          linkedAt: architect.linked_at,
        }}
        plans={mine.map((p) => ({ code: p.house_code, name: names.get(p.house_code) ?? `№ ${p.house_code} (katalogda yo‘q)`, ratePct: p.rate_pct, acceptedOn: p.accepted_on }))}
        choices={houses.filter((h) => !h.isSample && !takenByOthers.has(h.code)).map((h) => ({ code: h.code, name: h.name ?? `№ ${h.code}` }))}
        submissions={submissions}
        months={months}
        otherPayouts={otherPayouts}
      />
    </>
  );
}
