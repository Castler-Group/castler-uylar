"use server";

import { revalidatePath } from "next/cache";
import { DOCS_BUCKET, normalizePhone, prettyPhone, safeFileName } from "@/lib/accountRules";
import { isAdmin } from "@/lib/admin/session";
import { documentsReadyMessage, saleMessage, tellCustomer } from "@/lib/customerNotify";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { getHouse } from "@/lib/houses";
import { notifyTelegram } from "@/lib/telegram";

/**
 * The admin's «Buyurtmalar» and «Hujjatlar»: marking a sale (the plan then
 * appears in the customer's cabinet for good), and each plan's document set.
 */

type Result = { ok: true; message?: string } | { ok: false; message: string };

const SIGNED_OUT: Result = { ok: false, message: "Kirish muddati tugagan. Sahifani yangilab, parolni qayta kiriting." };
const NO_DB: Result = { ok: false, message: "Ma’lumotlar bazasi ulanmagan (SUPABASE_URL)." };
const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type CustomerRow = { id: string; telegram_user_id: number | null };

/** The account a sale belongs to: by its link, else by phone (a sale before the first sign-in waits under the phone). */
async function customerFor(customerId: string | null, phone: string): Promise<CustomerRow | null> {
  const service = db();
  if (!service) return null;
  const q = service.from("uylar_customers").select("id, telegram_user_id");
  const { data } = customerId ? await q.eq("id", customerId).maybeSingle() : await q.eq("phone", phone).maybeSingle();
  return (data as CustomerRow | null) ?? null;
}

async function hasDocuments(code: number): Promise<boolean> {
  const { data } = (await db()?.storage.from(DOCS_BUCKET).list(String(code), { limit: 2 })) ?? { data: null };
  return Boolean(data?.some((f) => f.id && !f.name.startsWith(".")));
}

/** After a sale: the customer hears from the bot (if they have signed in once), the founders get one line. */
async function announceSale(order: { customer_id: string | null; phone: string; name: string | null; house_code: number; locale: string | null }, price: number | null) {
  const house = await getHouse(order.house_code, "uz");
  const plan = house?.name ?? `№ ${order.house_code}`;
  const customer = await customerFor(order.customer_id, order.phone);
  const told = customer?.telegram_user_id
    ? await tellCustomer(customer.telegram_user_id, saleMessage(plan, order.house_code, order.locale, await hasDocuments(order.house_code)))
    : false;
  await notifyTelegram(
    [
      `💰 <b>Sotildi — tayyor loyiha</b>`,
      "",
      `📐 № ${order.house_code} · ${esc(plan)}`,
      price ? `💵 ${formatNumber(price)} so'm` : null,
      `👤 ${esc(order.name ?? "—")} · ${prettyPhone(order.phone)}`,
      told ? "✅ Mijozga Telegramda xabar berildi — loyiha kabinetida" : "ℹ️ Mijoz hali kabinetga kirmagan — kirganida loyiha o‘zi chiqadi",
    ]
      .filter((l) => l !== null)
      .join("\n"),
  );
  return told;
}

/** «Sotildi» on a request. */
export async function markPaid(orderId: string, price: number | null): Promise<Result> {
  if (!(await isAdmin())) return SIGNED_OUT;
  const service = db();
  if (!service) return NO_DB;
  if (price !== null && !(Number.isFinite(price) && price >= 0)) return { ok: false, message: "Narx noto‘g‘ri." };
  const { data, error } = await service
    .from("uylar_orders")
    .update({ status: "paid", price_uzs: price, paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("status", "new")
    .not("house_code", "is", null)
    .select("customer_id, phone, name, house_code, locale")
    .maybeSingle();
  if (error || !data) return { ok: false, message: error?.message ?? "Buyurtma topilmadi yoki allaqachon yopilgan." };
  const told = await announceSale(data as { customer_id: string | null; phone: string; name: string | null; house_code: number; locale: string | null }, price);
  revalidatePath("/admin/buyurtmalar");
  return { ok: true, message: told ? "Sotildi. Mijozga Telegramda xabar berildi." : "Sotildi. Mijoz kabinetga kirganida loyiha o‘zi chiqadi." };
}

/** «Bekor qilish» on a request (no deal). */
export async function cancelOrder(orderId: string): Promise<Result> {
  if (!(await isAdmin())) return SIGNED_OUT;
  const service = db();
  if (!service) return NO_DB;
  const { error } = await service.from("uylar_orders").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", orderId).eq("status", "new");
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/buyurtmalar");
  return { ok: true };
}

/** A sale that didn't start as a site request (phone call, office visit): recorded straight away as paid. */
export async function addSale(input: { phone: string; name: string; code: number; price: number | null }): Promise<Result> {
  if (!(await isAdmin())) return SIGNED_OUT;
  const service = db();
  if (!service) return NO_DB;
  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false, message: "Telefon raqamini to‘liq kiriting." };
  const house = Number.isInteger(input.code) ? await getHouse(input.code, "uz") : undefined;
  if (!house) return { ok: false, message: "Loyihani tanlang." };
  if (input.price !== null && !(Number.isFinite(input.price) && input.price >= 0)) return { ok: false, message: "Narx noto‘g‘ri." };
  const customer = await customerFor(null, phone);
  const now = new Date().toISOString();
  const order = {
    customer_id: customer?.id ?? null,
    phone,
    name: input.name.trim().slice(0, 80) || null,
    house_code: house.code,
    house_name: house.name ?? null,
    price_uzs: input.price,
    status: "paid",
    source: "admin",
    locale: "uz",
    paid_at: now,
  };
  const { error } = await service.from("uylar_orders").insert(order);
  if (error) return { ok: false, message: error.message };
  const told = await announceSale(order, input.price);
  revalidatePath("/admin/buyurtmalar");
  return { ok: true, message: told ? "Sotuv qo‘shildi. Mijozga Telegramda xabar berildi." : "Sotuv qo‘shildi. Mijoz kabinetga kirganida loyiha o‘zi chiqadi." };
}

/** Where the browser uploads one document (straight to storage, so big PDF/DWG sets skip the hosting's 4.5 MB limit). */
export async function documentUploadUrl(code: number, fileName: string): Promise<{ ok: true; url: string; name: string } | { ok: false; message: string }> {
  if (!(await isAdmin())) return SIGNED_OUT as { ok: false; message: string };
  const service = db();
  if (!service) return NO_DB as { ok: false; message: string };
  if (!Number.isInteger(code) || !(await getHouse(code, "uz"))) return { ok: false, message: "Loyiha topilmadi." };
  const name = safeFileName(fileName);
  const { data, error } = await service.storage.from(DOCS_BUCKET).createSignedUploadUrl(`${code}/${name}`, { upsert: true });
  if (error || !data) return { ok: false, message: error?.message ?? "Yuklash manzili olinmadi." };
  return { ok: true, url: data.signedUrl, name };
}

export async function deleteDocument(code: number, name: string): Promise<Result> {
  if (!(await isAdmin())) return SIGNED_OUT;
  const service = db();
  if (!service) return NO_DB;
  if (!Number.isInteger(code) || name.includes("/")) return { ok: false, message: "Noto‘g‘ri fayl." };
  const { error } = await service.storage.from(DOCS_BUCKET).remove([`${code}/${name}`]);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/hujjatlar");
  return { ok: true };
}

/** «Xaridorlarga xabar berish»: everyone who bought this plan and has Telegram hears the documents are ready. */
export async function announceDocuments(code: number): Promise<Result> {
  if (!(await isAdmin())) return SIGNED_OUT;
  const service = db();
  if (!service) return NO_DB;
  const house = await getHouse(code, "uz");
  if (!house) return { ok: false, message: "Loyiha topilmadi." };
  const { data } = await service.from("uylar_orders").select("customer_id, phone, locale").eq("house_code", code).eq("status", "paid");
  let told = 0;
  const seen = new Set<number>();
  for (const o of (data ?? []) as { customer_id: string | null; phone: string; locale: string | null }[]) {
    const customer = await customerFor(o.customer_id, o.phone);
    if (!customer?.telegram_user_id || seen.has(customer.telegram_user_id)) continue;
    seen.add(customer.telegram_user_id);
    if (await tellCustomer(customer.telegram_user_id, documentsReadyMessage(house.name ?? `№ ${code}`, code, o.locale))) told++;
  }
  return { ok: true, message: told ? `${told} ta xaridorga xabar yuborildi.` : "Telegramda xabar oladigan xaridor yo‘q (hali kabinetga kirmagan)." };
}
