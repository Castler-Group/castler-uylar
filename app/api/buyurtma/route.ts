import { NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { currentCustomer } from "@/lib/account";
import { normalizePhone, prettyPhone, type ContactVia } from "@/lib/accountRules";
import { cleanOrderItems } from "@/lib/cartRules";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { getHouse } from "@/lib/houses";
import { PACKAGE_LABEL_UZ, packagePrice } from "@/lib/packages";
import { notifyTelegram } from "@/lib/telegram";

/**
 * The cart's checkout («Buyurtma berish»): one order row per plan (status
 * 'new', with its set and price) and one message to the founders' group.
 * Prices come from the plans themselves, never from the browser. Nothing is
 * paid here — the manager calls, confirms and says how to pay.
 */

interface Payload {
  name?: string;
  phone?: string;
  contactVia?: string;
  comment?: string;
  items?: unknown;
  locale?: string;
  /** Honeypot — a hidden field real visitors never fill in. */
  website?: string;
}

const escapeHtml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Best-effort flood guard per server instance: 5 orders / 10 min / IP.
const recent = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  hits.push(now);
  recent.set(ip, hits);
  return hits.length > 5;
}

export async function POST(request: Request) {
  let body: Payload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (body.website) return NextResponse.json({ ok: true });

  const name = (body.name ?? "").trim().slice(0, 80);
  const phone = normalizePhone(body.phone ?? "");
  const comment = (body.comment ?? "").trim().slice(0, 1000);
  const contactVia: ContactVia = body.contactVia === "telegram" ? "telegram" : "call";
  const wanted = cleanOrderItems(body.items);
  if (name.length < 2 || !phone || wanted.length === 0) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (tooMany(ip)) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });

  const locale = routing.locales.find((l) => l === body.locale) ?? routing.defaultLocale;
  const found = await Promise.all(wanted.map(async (item) => ({ item, house: await getHouse(item.code, "uz") })));
  const lines = found.flatMap(({ item, house }) => (house ? [{ house, pkg: item.package, price: packagePrice(house, item.package) }] : []));
  if (lines.length === 0) return NextResponse.json({ ok: false, error: "gone" }, { status: 400 });
  const total = lines.reduce((sum, l) => sum + l.price, 0);
  const customer = await currentCustomer().catch(() => null);

  // The order rows first: even if Telegram is down, the request is kept (admin «Buyurtmalar»).
  const service = db();
  let saved = false;
  if (service) {
    const { error } = await service.from("uylar_orders").insert(
      lines.map((l) => ({
        customer_id: customer?.id ?? null,
        phone,
        name,
        house_code: l.house.code,
        house_name: l.house.name ?? null,
        price_uzs: l.price,
        package: l.pkg,
        contact_via: contactVia,
        comment: comment || null,
        source: "site",
        locale,
      })),
    );
    if (error) console.error("buyurtma: orders not saved:", error.message);
    saved = !error;
  }

  const e = escapeHtml;
  const origin = new URL(request.url).origin;
  const time = new Intl.DateTimeFormat("uz-UZ", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(new Date());
  const text = [
    `🛒 <b>Yangi buyurtma — savatdan</b>${lines.length > 1 ? ` (${lines.length} ta loyiha)` : ""}`,
    "",
    ...lines.flatMap((l) => [
      `📐 № ${l.house.code}${l.house.name ? ` · ${e(l.house.name)}` : ""}`,
      `     ${PACKAGE_LABEL_UZ[l.pkg]} — ${formatNumber(l.price)} so'm${l.house.isSample ? " (namuna narx)" : ""}`,
      `     🔗 ${origin}/${locale}/loyihalar/${l.house.code}`,
    ]),
    ...(lines.length > 1 ? ["", `💵 Jami: ${formatNumber(total)} so'm`] : []),
    "",
    `👤 Ism: ${e(name)}`,
    `📞 Telefon: ${prettyPhone(phone)}`,
    `📲 Bog‘lanish: ${contactVia === "telegram" ? "Telegramda yozish" : "Qo‘ng‘iroq qilish"}`,
    ...(comment ? [`💬 Izoh: ${e(comment)}`] : []),
    `🌐 Til: ${locale.toUpperCase()}`,
    `🕐 ${time}`,
    ...(customer ? ["🔐 Kabinetga kirgan mijoz"] : []),
    ...(saved ? [] : ["⚠️ Bazaga yozilmadi — admin «Buyurtmalar»da ko‘rinmaydi"]),
  ].join("\n");
  const sent = await notifyTelegram(text);

  if (!saved && !sent) return NextResponse.json({ ok: false, error: "send_failed" }, { status: 502 });
  return NextResponse.json({ ok: true, signedIn: Boolean(customer) });
}
