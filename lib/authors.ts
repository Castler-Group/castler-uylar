import "server-only";

import { currentCustomer, type Customer } from "./account";
import { hashToken, newToken } from "./accountTokens";
import type { StatEvent, StatOrder } from "./authorStats";
import { db } from "./db";

/**
 * «Muallif kabineti» on the server: partner architects, their plans, their
 * submissions and payouts (migration 0054_uylar_architects.sql in the Castler
 * app), and the raw numbers their panel is worked out from (lib/authorStats.ts).
 */

export interface Architect {
  id: string;
  full_name: string;
  display_name: string;
  phone: string | null;
  note: string | null;
  customer_id: string | null;
  invited_at: string | null;
  linked_at: string | null;
  active: boolean;
  created_at: string;
}

export interface PlanAuthor {
  house_code: number;
  architect_id: string;
  rate_pct: 30 | 40;
  accepted_on: string;
}

export type SubmissionStatus = "sent" | "reviewing" | "changes" | "accepted" | "rejected" | "listed";
export const SUBMISSION_STATUSES: SubmissionStatus[] = ["sent", "reviewing", "changes", "accepted", "rejected", "listed"];

export interface Submission {
  id: string;
  architect_id: string;
  title: string;
  sent_on: string;
  status: SubmissionStatus;
  note: string | null;
  house_code: number | null;
  updated_at: string;
}

export interface Payout {
  id: string;
  architect_id: string;
  /** "2026-12-01" — the month the sales were in. */
  month: string;
  amount_uzs: number;
  paid_on: string;
  note: string | null;
}

const ARCHITECT_COLUMNS = "id, full_name, display_name, phone, note, customer_id, invited_at, linked_at, active, created_at";

/** The signed-in customer and, if they are a partner architect, their record. */
export async function currentAuthor(): Promise<{ customer: Customer | null; author: Architect | null }> {
  const customer = await currentCustomer();
  const service = db();
  if (!customer || !service) return { customer, author: null };
  const { data } = await service.from("uylar_architects").select(ARCHITECT_COLUMNS).eq("customer_id", customer.id).eq("active", true).maybeSingle();
  return { customer, author: (data as Architect | null) ?? null };
}

/** Is this customer a partner architect? For the «Muallif kabineti» link in the cabinet. */
export async function isAuthor(customerId: string): Promise<boolean> {
  const service = db();
  if (!service) return false;
  const { count } = await service.from("uylar_architects").select("id", { count: "exact", head: true }).eq("customer_id", customerId).eq("active", true);
  return Boolean(count);
}

/** The name shown on a plan's page («Muallif: …»), or null for Castler's own plans. */
export async function authorForPlan(code: number): Promise<string | null> {
  const service = db();
  if (!service) return null;
  const { data } = await service.from("uylar_plan_authors").select("architect:architect_id (display_name, active)").eq("house_code", code).maybeSingle();
  const a = (data?.architect ?? null) as unknown as { display_name: string; active: boolean } | null;
  return a?.active ? a.display_name : null;
}

// ── Invites ──────────────────────────────────────────────────────────────────

/** A fresh one-time invite code for an architect (any earlier link stops working). Only its hash is stored. */
export async function newInvite(architectId: string): Promise<string | null> {
  const service = db();
  if (!service) return null;
  const code = newToken();
  const { error } = await service
    .from("uylar_architects")
    .update({ invite_hash: hashToken(code), invited_at: new Date().toISOString() })
    .eq("id", architectId)
    .is("customer_id", null);
  return error ? null : code;
}

const validCode = (code: string) => /^[A-Za-z0-9_-]{20,64}$/.test(code);

/** The architect an unused invite is for (to greet them by name before they accept), or null. */
export async function inviteFor(code: string): Promise<Pick<Architect, "id" | "display_name"> | null> {
  const service = db();
  if (!service || !validCode(code)) return null;
  const { data } = await service
    .from("uylar_architects")
    .select("id, display_name")
    .eq("invite_hash", hashToken(code))
    .is("customer_id", null)
    .eq("active", true)
    .maybeSingle();
  return (data as Pick<Architect, "id" | "display_name"> | null) ?? null;
}

/**
 * The signed-in customer accepts an invite: their account becomes the
 * architect's. The code is used up; a customer can be only one architect.
 */
export async function acceptInvite(code: string, customerId: string): Promise<"ok" | "invalid" | "taken"> {
  const service = db();
  if (!service || !validCode(code)) return "invalid";
  if (await isAuthor(customerId)) return "taken";
  const { data, error } = await service
    .from("uylar_architects")
    .update({ customer_id: customerId, linked_at: new Date().toISOString(), invite_hash: null })
    .eq("invite_hash", hashToken(code))
    .is("customer_id", null)
    .eq("active", true)
    .select("id");
  if (error) {
    console.error("authors: invite not accepted:", error.message);
    return error.code === "23505" ? "taken" : "invalid";
  }
  return data?.length ? "ok" : "invalid";
}

// ── What a panel is made of ──────────────────────────────────────────────────

export async function plansOf(architectId: string): Promise<PlanAuthor[]> {
  const service = db();
  if (!service) return [];
  const { data } = await service.from("uylar_plan_authors").select("house_code, architect_id, rate_pct, accepted_on").eq("architect_id", architectId).order("house_code");
  return (data ?? []) as PlanAuthor[];
}

export async function submissionsOf(architectId: string): Promise<Submission[]> {
  const service = db();
  if (!service) return [];
  const { data } = await service
    .from("uylar_submissions")
    .select("id, architect_id, title, sent_on, status, note, house_code, updated_at")
    .eq("architect_id", architectId)
    .order("sent_on", { ascending: false })
    .order("created_at", { ascending: false });
  return (data ?? []) as Submission[];
}

export async function payoutsOf(architectId: string): Promise<Payout[]> {
  const service = db();
  if (!service) return [];
  const { data } = await service.from("uylar_payouts").select("id, architect_id, month, amount_uzs, paid_on, note").eq("architect_id", architectId).order("month", { ascending: false });
  return ((data ?? []) as Payout[]).map((p) => ({ ...p, amount_uzs: Number(p.amount_uzs) }));
}

/** Orders for these plans — only what the numbers need: no names, no phones. */
export async function ordersFor(codes: number[]): Promise<StatOrder[]> {
  const service = db();
  if (!service || !codes.length) return [];
  const { data } = await service.from("uylar_orders").select("house_code, price_uzs, status, created_at, paid_at").in("house_code", codes);
  return ((data ?? []) as StatOrder[]).map((o) => ({ ...o, price_uzs: o.price_uzs == null ? null : Number(o.price_uzs) }));
}

/**
 * The site's own visit records since a moment: every event on a plan page, and
 * the cart buttons' own events anywhere («Savatga №112 …», «Sotib olish №112 …»
 * — a catalogue card names its plan). Read a thousand at a time — about 3 000
 * events in the first 16 days.
 */
export async function planEvents(sinceMs: number): Promise<StatEvent[]> {
  const service = db();
  if (!service) return [];
  const out: StatEvent[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await service
      .from("site_events")
      .select("at, type, path, session, visitor, seconds, scroll, label")
      .eq("site", "uylar")
      .gte("at", new Date(sinceMs).toISOString())
      // PostgREST's or(): * is the wildcard, a value with a space is quoted.
      .or('path.ilike.*/loyihalar/*,label.like."Savatga №*",label.like."Sotib olish №*"')
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) {
      console.error("authors: visits not loaded:", error.message);
      break;
    }
    out.push(...((data ?? []) as StatEvent[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

// ── The admin's «Arxitektorlar» ──────────────────────────────────────────────

export async function allArchitects(): Promise<Architect[]> {
  const service = db();
  if (!service) return [];
  const { data } = await service.from("uylar_architects").select(ARCHITECT_COLUMNS).order("created_at", { ascending: false });
  return (data ?? []) as Architect[];
}

export async function architectById(id: string): Promise<Architect | null> {
  const service = db();
  if (!service || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await service.from("uylar_architects").select(ARCHITECT_COLUMNS).eq("id", id).maybeSingle();
  return (data as Architect | null) ?? null;
}

export async function allPlanAuthors(): Promise<PlanAuthor[]> {
  const service = db();
  if (!service) return [];
  const { data } = await service.from("uylar_plan_authors").select("house_code, architect_id, rate_pct, accepted_on");
  return (data ?? []) as PlanAuthor[];
}

export async function allPayouts(): Promise<Payout[]> {
  const service = db();
  if (!service) return [];
  const { data } = await service.from("uylar_payouts").select("id, architect_id, month, amount_uzs, paid_on, note");
  return ((data ?? []) as Payout[]).map((p) => ({ ...p, amount_uzs: Number(p.amount_uzs) }));
}
