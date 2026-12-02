import "server-only";

import { PACKAGE_LABEL_RU, PACKAGE_LABEL_UZ, type PackageId } from "./packages";
import { SITE_URL } from "./site";
import { customerBot } from "./customerBot";

/**
 * A private message to a site customer from «Castler Uylar», the customers'
 * bot (lib/customerBot.ts). Someone who only ever talked to @castler_salesbot
 * (before the customers' bot existed) can't be written to by it — then the
 * old bot tries. Returns false instead of throwing.
 */
export async function tellCustomer(telegramUserId: number, html: string): Promise<boolean> {
  const tokens = [...new Set([(await customerBot()).token, process.env.TELEGRAM_BOT_TOKEN].filter((t): t is string => Boolean(t)))];
  for (const token of tokens) if (await sendAs(token, telegramUserId, html)) return true;
  return false;
}

async function sendAs(token: string, telegramUserId: number, html: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: telegramUserId, text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true } }),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!body.ok) console.error("tellCustomer: Telegram refused:", body.description);
    return Boolean(body.ok);
  } catch (err) {
    console.error("tellCustomer failed:", err);
    return false;
  }
}

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const cabinetUrl = (locale: string | null) => `${SITE_URL}/${locale === "ru" ? "ru" : "uz"}/kabinet`;

/** "Your plan is in your cabinet" — when the team marks a sale. */
export function saleMessage(plan: string, code: number, set: PackageId, locale: string | null, hasDocuments: boolean): string {
  if (locale === "ru") {
    return `🎉 Проект «${esc(plan)}» (№ ${code}, ${PACKAGE_LABEL_RU[set].toLowerCase()}) добавлен в ваш кабинет.\n\n${hasDocuments ? "Документы можно скачать в любое время" : "Документы появятся там, как только будут готовы — мы сообщим"}: ${cabinetUrl(locale)}`;
  }
  return `🎉 «${esc(plan)}» loyihasi (№ ${code}, ${PACKAGE_LABEL_UZ[set].toLowerCase()}) kabinetingizga qo‘shildi.\n\n${hasDocuments ? "Hujjatlarni istalgan vaqtda yuklab olishingiz mumkin" : "Hujjatlar tayyor bo‘lishi bilan shu yerda paydo bo‘ladi — xabar beramiz"}: ${cabinetUrl(locale)}`;
}

/** "The documents are ready" — when the team uploads a bought plan's files (one set). */
export function documentsReadyMessage(plan: string, code: number, set: PackageId, locale: string | null): string {
  return locale === "ru"
    ? `📁 Документы проекта «${esc(plan)}» (№ ${code}) — ${PACKAGE_LABEL_RU[set].toLowerCase()} — готовы, скачайте их в кабинете: ${cabinetUrl(locale)}`
    : `📁 «${esc(plan)}» loyihasi (№ ${code}) hujjatlari — ${PACKAGE_LABEL_UZ[set].toLowerCase()} — tayyor, kabinetingizdan yuklab oling: ${cabinetUrl(locale)}`;
}
