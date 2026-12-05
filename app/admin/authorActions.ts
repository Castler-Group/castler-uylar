"use server";

import { revalidatePath } from "next/cache";
import { normalizePhone } from "@/lib/accountRules";
import { isAdmin } from "@/lib/admin/session";
import { newInvite, SUBMISSION_STATUSES, type SubmissionStatus } from "@/lib/authors";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

/**
 * The admin's «Arxitektorlar»: partner architects, which catalogue plans are
 * theirs (and their share), the projects they've sent, and payouts. Every
 * action checks the admin session itself.
 */

type Result = { ok: true; message?: string; id?: string; link?: string } | { ok: false; message: string };

const SIGNED_OUT: Result = { ok: false, message: "Kirish muddati tugagan. Sahifani yangilab, parolni qayta kiriting." };
const NO_DB: Result = { ok: false, message: "Ma’lumotlar bazasi ulanmagan (SUPABASE_URL)." };
const FAILED: Result = { ok: false, message: "Saqlanmadi. Qayta urinib ko‘ring." };

const clean = (v: string | null | undefined, max = 200) => (v ?? "").trim().slice(0, max);
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const inviteLink = (code: string) => `${SITE_URL}/uz/kabinet/muallif?taklif=${code}`;

function refresh(architectId?: string) {
  revalidatePath("/admin/arxitektorlar");
  if (architectId) revalidatePath(`/admin/arxitektorlar/${architectId}`);
}

async function guard(): Promise<Result | null> {
  if (!(await isAdmin())) return SIGNED_OUT;
  if (!db()) return NO_DB;
  return null;
}

/** A new partner architect, and their first invite link. */
export async function createArchitect(input: { fullName: string; displayName: string; phone: string; note: string }): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  const fullName = clean(input.fullName, 120);
  const displayName = clean(input.displayName, 80) || fullName;
  if (!fullName) return { ok: false, message: "Ism-familiyani kiriting." };
  const phone = input.phone.trim() ? normalizePhone(input.phone) : null;
  if (input.phone.trim() && !phone) return { ok: false, message: "Telefon raqami noto‘g‘ri." };
  const { data, error } = await db()!
    .from("uylar_architects")
    .insert({ full_name: fullName, display_name: displayName, phone, note: clean(input.note, 1000) || null })
    .select("id")
    .single();
  if (error || !data) return FAILED;
  const code = await newInvite(data.id as string);
  refresh();
  return code ? { ok: true, id: data.id as string, link: inviteLink(code), message: "Qo‘shildi. Taklif havolasini nusxalab, arxitektorga yuboring." } : { ok: true, id: data.id as string, message: "Qo‘shildi, lekin havola yaratilmadi — «Yangi havola»ni bosing." };
}

/** A fresh invite link (the old one stops working). Only while they haven't joined. */
export async function regenerateInvite(architectId: string): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  const code = await newInvite(architectId);
  if (!code) return FAILED;
  refresh(architectId);
  return { ok: true, link: inviteLink(code), message: "Yangi havola tayyor — eskisi endi ishlamaydi." };
}

export async function updateArchitect(architectId: string, input: { displayName: string; phone: string; note: string; active: boolean }): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  const displayName = clean(input.displayName, 80);
  if (!displayName) return { ok: false, message: "Saytda ko‘rinadigan ismni kiriting." };
  const phone = input.phone.trim() ? normalizePhone(input.phone) : null;
  if (input.phone.trim() && !phone) return { ok: false, message: "Telefon raqami noto‘g‘ri." };
  const { error } = await db()!
    .from("uylar_architects")
    .update({ display_name: displayName, phone, note: clean(input.note, 1000) || null, active: input.active })
    .eq("id", architectId);
  if (error) return FAILED;
  refresh(architectId);
  return { ok: true, message: "Saqlandi." };
}

/** A catalogue plan becomes this architect's (one author per plan), with their share. */
export async function assignPlan(architectId: string, code: number, ratePct: number, acceptedOn: string): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  if (!Number.isInteger(code) || code <= 0) return { ok: false, message: "Loyihani tanlang." };
  if (ratePct !== 30 && ratePct !== 40) return { ok: false, message: "Ulush 40 % yoki 30 % bo‘ladi." };
  if (!isDay(acceptedOn)) return { ok: false, message: "Qabul sanasini kiriting." };
  const service = db()!;
  const { data: taken } = await service.from("uylar_plan_authors").select("architect_id").eq("house_code", code).maybeSingle();
  if (taken && taken.architect_id !== architectId) return { ok: false, message: `№ ${code} boshqa muallifga biriktirilgan. Avval o‘sha yerdan olib tashlang.` };
  const { error } = await service.from("uylar_plan_authors").upsert({ house_code: code, architect_id: architectId, rate_pct: ratePct, accepted_on: acceptedOn });
  if (error) return FAILED;
  refresh(architectId);
  revalidatePath("/[locale]/loyihalar/[code]", "page");
  return { ok: true, message: `№ ${code} biriktirildi (${ratePct} %).` };
}

export async function removePlan(architectId: string, code: number): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  const { error } = await db()!.from("uylar_plan_authors").delete().eq("house_code", code).eq("architect_id", architectId);
  if (error) return FAILED;
  refresh(architectId);
  revalidatePath("/[locale]/loyihalar/[code]", "page");
  return { ok: true, message: `№ ${code} olib tashlandi.` };
}

export async function addSubmission(architectId: string, title: string, sentOn: string): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  const name = clean(title, 160);
  if (!name) return { ok: false, message: "Loyiha nomini kiriting." };
  if (!isDay(sentOn)) return { ok: false, message: "Yuborilgan sanani kiriting." };
  const { error } = await db()!.from("uylar_submissions").insert({ architect_id: architectId, title: name, sent_on: sentOn });
  if (error) return FAILED;
  refresh(architectId);
  return { ok: true, message: "Qo‘shildi." };
}

export async function updateSubmission(architectId: string, id: string, input: { status: SubmissionStatus; note: string; houseCode: number | null }): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  if (!SUBMISSION_STATUSES.includes(input.status)) return { ok: false, message: "Holatni tanlang." };
  const { error } = await db()!
    .from("uylar_submissions")
    .update({ status: input.status, note: clean(input.note, 1000) || null, house_code: input.houseCode, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("architect_id", architectId);
  if (error) return FAILED;
  refresh(architectId);
  return { ok: true, message: "Saqlandi." };
}

export async function deleteSubmission(architectId: string, id: string): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  const { error } = await db()!.from("uylar_submissions").delete().eq("id", id).eq("architect_id", architectId);
  if (error) return FAILED;
  refresh(architectId);
  return { ok: true, message: "O‘chirildi." };
}

/** «To‘landi» for a month of sales (month = "2026-12"). Saving again for the same month changes it. */
export async function markPayout(architectId: string, month: string, amount: number, paidOn: string, note: string): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  if (!/^\d{4}-\d{2}$/.test(month)) return { ok: false, message: "Oyni tanlang." };
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, message: "Summani kiriting." };
  if (!isDay(paidOn)) return { ok: false, message: "To‘langan sanani kiriting." };
  const { error } = await db()!
    .from("uylar_payouts")
    .upsert({ architect_id: architectId, month: `${month}-01`, amount_uzs: Math.round(amount), paid_on: paidOn, note: clean(note, 300) || null }, { onConflict: "architect_id,month" });
  if (error) return FAILED;
  refresh(architectId);
  return { ok: true, message: "To‘lov saqlandi — muallif kabinetida «To‘landi» ko‘rinadi." };
}

export async function removePayout(architectId: string, id: string): Promise<Result> {
  const stop = await guard();
  if (stop) return stop;
  const { error } = await db()!.from("uylar_payouts").delete().eq("id", id).eq("architect_id", architectId);
  if (error) return FAILED;
  refresh(architectId);
  return { ok: true, message: "O‘chirildi." };
}
