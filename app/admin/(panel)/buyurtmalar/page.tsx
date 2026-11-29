import { OrdersBoard, type AdminOrder } from "@/components/admin/OrdersBoard";
import { getAdminHouses } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";
import { packagePrice, PACKAGES, type PackageId } from "@/lib/packages";

export const dynamic = "force-dynamic";

/** «Buyurtmalar»: site requests and sales. «Sotildi» puts the plan into the customer's cabinet. */
export default async function OrdersPage() {
  await requireAdmin();
  const service = db();
  const [houses, orders, customers] = await Promise.all([
    getAdminHouses(),
    service
      ? service
          .from("uylar_orders")
          .select("id, customer_id, phone, name, house_code, house_name, price_uzs, package, contact_via, status, comment, source, created_at, paid_at")
          .order("created_at", { ascending: false })
          .limit(300)
      : null,
    service ? service.from("uylar_customers").select("id, phone, telegram_user_id") : null,
  ]);
  // Who has signed in (and can get a Telegram message): by account id or by phone.
  const signedIn = new Set<string>();
  for (const c of (customers?.data ?? []) as { id: string; phone: string | null; telegram_user_id: number | null }[]) {
    if (!c.telegram_user_id) continue;
    signedIn.add(c.id);
    if (c.phone) signedIn.add(c.phone);
  }
  const rows: AdminOrder[] = ((orders?.data ?? []) as Omit<AdminOrder, "hasAccount">[]).map((o) => ({
    ...o,
    hasAccount: signedIn.has(o.customer_id ?? "") || signedIn.has(o.phone),
  }));

  return (
    <>
      <h1 className="font-display text-[44px] leading-none">Buyurtmalar</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Saytdan kelgan so‘rovlar va sotuvlar. Mijoz to‘lagach «Sotildi»ni bosing — loyiha uning kabinetida doim turadi, hujjatlar «Hujjatlar» bo‘limidan olinadi.
      </p>
      {!service ? (
        <p className="mt-8 rounded-xl border border-line bg-paper px-6 py-10 text-ink-soft">Ma’lumotlar bazasi ulanmagan (SUPABASE_URL va SUPABASE_SERVICE_ROLE_KEY).</p>
      ) : (
        <OrdersBoard
          orders={rows}
          houses={houses
            .filter((h) => !h.isSample)
            .map((h) => ({
              code: h.code,
              name: h.name ?? `№ ${h.code}`,
              prices:
                h.priceUzs != null
                  ? (Object.fromEntries(PACKAGES.map((p) => [p, packagePrice({ priceUzs: h.priceUzs as number, eskizPriceUzs: h.eskizPriceUzs, muhandislikPriceUzs: h.muhandislikPriceUzs }, p)])) as Record<PackageId, number>)
                  : null,
            }))}
        />
      )}
    </>
  );
}
