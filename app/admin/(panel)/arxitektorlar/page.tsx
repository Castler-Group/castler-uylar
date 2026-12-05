import { ArchitectsBoard } from "@/components/admin/ArchitectsBoard";
import { requireAdmin } from "@/lib/admin/session";
import { architectsOverview } from "@/lib/authorPanel";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** «Arxitektorlar»: partner architects whose plans are in the catalogue — who has joined, their plans, sales and what is owed. */
export default async function ArchitectsPage() {
  await requireAdmin();
  const service = db();
  const rows = await architectsOverview();

  return (
    <>
      <h1 className="font-display text-[44px] leading-none">Arxitektorlar</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Hamkor arxitektorlar: ularning katalogdagi loyihalari, sotuvlari va to‘lanishi kerak bo‘lgan ulushi. Yangi arxitektorni qo‘shing — taklif havolasini nusxalab, unga o‘zingiz yuboring.
      </p>
      {!service ? (
        <p className="mt-8 rounded-xl border border-line bg-paper px-6 py-10 text-ink-soft">Ma’lumotlar bazasi ulanmagan (SUPABASE_URL va SUPABASE_SERVICE_ROLE_KEY).</p>
      ) : (
        <ArchitectsBoard rows={rows} />
      )}
    </>
  );
}
