/**
 * Accounts and the cabinet — the shared, browser-safe parts (phones, file
 * names, orders). The one-time tokens live in lib/accountTokens.ts (server).
 *
 * Signing in: the site makes a one-time login and sends the visitor to
 * t.me/castler_salesbot?start=uylar_<token>. The Castler app's bot asks them to
 * share their phone number (or, next time, to tap «Tasdiqlash») and marks the
 * login confirmed; the waiting page turns it into a session cookie.
 */

import { openSections, packageOf, type PackageId } from "./packages";

export const SESSION_COOKIE = "uylar_sid";
export const SESSION_DAYS = 180;
/** How long a login link stays usable (getting to Telegram and back on a phone can take a while). */
export const LOGIN_MINUTES = 30;
export const BOT_USERNAME = "castler_salesbot";
/** The plans' document sets: private, <plan number>/<set>/<file> (set = eskiz | ishchi | muhandislik, lib/packages.ts). */
export const DOCS_BUCKET = "uylar-hujjatlar";

/** "+998 90 123 45 67", "998901234567", "901234567" → "+998901234567"; other countries kept as +<digits>; junk → null. */
export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 9) digits = `998${digits}`;
  if (digits.startsWith("998") && digits.length !== 12) return null;
  if (digits.length < 9 || digits.length > 15) return null;
  return `+${digits}`;
}

/** "+998901234567" → "+998 90 123 45 67" for showing; anything else as it is. */
export function prettyPhone(phone: string): string {
  const m = phone.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone;
}

/**
 * A document's name as stored: letters (Latin/Cyrillic), digits, dot, dash and
 * underscore; spaces become dashes. Keeps the extension, never empty, ≤ 120 chars.
 */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFC")
    .replace(/[\s/\\]+/g, "-")
    .replace(/[^\p{L}\p{N}._-]/gu, "")
    .replace(/-{2,}/g, "-")
    .replace(/^[.-]+/, "");
  return (cleaned || "hujjat").slice(-120);
}

export type OrderStatus = "new" | "paid" | "cancelled";
export type ContactVia = "call" | "telegram";

export interface Order {
  id: string;
  customer_id: string | null;
  phone: string;
  name: string | null;
  house_code: number | null;
  house_name: string | null;
  price_uzs: number | null;
  /** Which document set; null on non-plan requests (and is read as Ishchi on a plan). */
  package: PackageId | null;
  contact_via: ContactVia | null;
  status: OrderStatus;
  comment: string | null;
  source: "site" | "admin";
  locale: string | null;
  paid_at: string | null;
  created_at: string;
}

/** May this customer download this plan's documents? Only with a paid order for it. */
export const ownsPlan = (orders: Pick<Order, "house_code" | "status">[], code: number): boolean =>
  orders.some((o) => o.status === "paid" && o.house_code === code);

/** The document folders of a plan this customer may open: those of the biggest set they paid for, and the smaller ones. */
export const plansSections = (orders: Pick<Order, "house_code" | "status" | "package">[], code: number): PackageId[] =>
  openSections(orders.filter((o) => o.status === "paid" && o.house_code === code).map((o) => packageOf(o.package)));
