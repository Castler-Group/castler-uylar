import "server-only";

import { cookies } from "next/headers";
import { db } from "./db";
import { DOCS_BUCKET, LOGIN_MINUTES, plansSections, SESSION_COOKIE, SESSION_DAYS, type Order } from "./accountRules";
import { isPackage, PACKAGES, type PackageId } from "./packages";
import { hashToken, loginCode, newToken, telegramLoginUrl } from "./accountTokens";
import { customerBot } from "./customerBot";

/** Accounts and the cabinet on the server — see lib/accountRules.ts for how signing in works. */

export interface Customer {
  id: string;
  phone: string | null;
  name: string | null;
  telegram_username: string | null;
}

export interface PlanDocument {
  name: string;
  size: number;
}

const ORDER_COLUMNS = "id, customer_id, phone, name, house_code, house_name, price_uzs, package, contact_via, status, comment, source, locale, paid_at, created_at";

/** A new one-time login: the token goes into the Telegram link, the code is shown on the page and in the bot. */
export async function startLogin(locale: "uz" | "ru"): Promise<{ token: string; code: string; url: string } | null> {
  const service = db();
  if (!service) return null;
  const token = newToken();
  const code = loginCode();
  const { error } = await service.from("uylar_logins").insert({
    token_hash: hashToken(token),
    code,
    locale,
    expires_at: new Date(Date.now() + LOGIN_MINUTES * 60_000).toISOString(),
  });
  if (error) {
    console.error("account: login not started:", error.message);
    return null;
  }
  return { token, code, url: telegramLoginUrl((await customerBot()).username, token) };
}

/**
 * The waiting page asks: has the bot confirmed this login? On "ok" the login is
 * used up (only one browser gets it) and a new session token is returned.
 */
export async function pollLogin(token: string): Promise<{ status: "pending" | "expired" } | { status: "ok"; session: string }> {
  const service = db();
  if (!service || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) return { status: "expired" };
  const { data } = await service
    .from("uylar_logins")
    .select("id, status, customer_id, expires_at")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (!data || new Date(data.expires_at as string).getTime() <= Date.now() || data.status === "used") return { status: "expired" };
  if (data.status !== "confirmed" || !data.customer_id) return { status: "pending" };

  // Claim it: only the first request that flips confirmed → used gets the session.
  const { data: claimed } = await service.from("uylar_logins").update({ status: "used" }).eq("id", data.id).eq("status", "confirmed").select("id");
  if (!claimed?.length) return { status: "expired" };
  const session = newToken();
  const { error } = await service.from("uylar_sessions").insert({
    token_hash: hashToken(session),
    customer_id: data.customer_id,
    expires_at: new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString(),
    last_seen_at: new Date().toISOString(),
  });
  if (error) {
    console.error("account: session not saved:", error.message);
    return { status: "expired" };
  }
  return { status: "ok", session };
}

export const sessionCookie = (value: string) => ({
  name: SESSION_COOKIE,
  value,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DAYS * 86_400,
});

/** The signed-in customer of this request, or null. */
export async function currentCustomer(): Promise<Customer | null> {
  const service = db();
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!service || !raw || raw.length > 64) return null;
  const { data } = await service
    .from("uylar_sessions")
    .select("token_hash, expires_at, last_seen_at, customer:customer_id (id, phone, name, telegram_username)")
    .eq("token_hash", hashToken(raw))
    .maybeSingle();
  if (!data || new Date(data.expires_at as string).getTime() <= Date.now()) return null;
  const customer = data.customer as unknown as Customer | null;
  // "Last seen", at most once an hour.
  if (!data.last_seen_at || Date.now() - new Date(data.last_seen_at as string).getTime() > 3_600_000) {
    const now = new Date().toISOString();
    await Promise.all([
      service.from("uylar_sessions").update({ last_seen_at: now }).eq("token_hash", data.token_hash),
      customer ? service.from("uylar_customers").update({ last_seen_at: now }).eq("id", customer.id) : null,
    ]);
  }
  return customer;
}

/** Signing out: this browser's session is deleted (the cookie is cleared by the caller). */
export async function endSession(): Promise<void> {
  const service = db();
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (service && raw) await service.from("uylar_sessions").delete().eq("token_hash", hashToken(raw));
}

/**
 * The customer's orders — their own and any recorded under their phone before
 * they had an account (those get linked to them now). Newest first.
 */
export async function customerOrders(customer: Customer): Promise<Order[]> {
  const service = db();
  if (!service) return [];
  const filter = customer.phone ? `customer_id.eq.${customer.id},phone.eq."${customer.phone}"` : `customer_id.eq.${customer.id}`;
  const { data, error } = await service.from("uylar_orders").select(ORDER_COLUMNS).or(filter).order("created_at", { ascending: false });
  if (error) {
    console.error("account: orders not loaded:", error.message);
    return [];
  }
  const orders = (data ?? []) as Order[];
  const unlinked = orders.filter((o) => !o.customer_id).map((o) => o.id);
  if (unlinked.length) await service.from("uylar_orders").update({ customer_id: customer.id }).in("id", unlinked);
  return orders;
}

/** One folder of a plan's documents (uploaded in the admin «Hujjatlar»): <plan>/<set>/<file>. */
async function listFolder(code: number, set: PackageId): Promise<PlanDocument[]> {
  const service = db();
  if (!service) return [];
  const { data, error } = await service.storage.from(DOCS_BUCKET).list(`${code}/${set}`, { limit: 100, sortBy: { column: "name", order: "asc" } });
  if (error) {
    console.error("account: documents not listed:", error.message);
    return [];
  }
  return (data ?? [])
    .filter((f) => f.id && !f.name.startsWith("."))
    .map((f) => ({ name: f.name, size: Number((f.metadata as { size?: number } | null)?.size ?? 0) }));
}

/** The documents of the given sets of a plan, set by set. */
export async function planDocuments(code: number, sets: PackageId[]): Promise<{ set: PackageId; docs: PlanDocument[] }[]> {
  return Promise.all(PACKAGES.filter((p) => sets.includes(p)).map(async (set) => ({ set, docs: await listFolder(code, set) })));
}

/** A 10-minute download link — only from a set (or a smaller one) of a plan this customer has bought. */
export async function documentUrl(customer: Customer, code: number, set: string, name: string): Promise<string | null> {
  const service = db();
  if (!service || !isPackage(set) || name.includes("/") || name.startsWith(".")) return null;
  if (!plansSections(await customerOrders(customer), code).includes(set)) return null;
  const { data, error } = await service.storage.from(DOCS_BUCKET).createSignedUrl(`${code}/${set}/${name}`, 600, { download: name });
  if (error) {
    console.error("account: download link not made:", error.message);
    return null;
  }
  return data?.signedUrl ?? null;
}
