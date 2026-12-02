import "server-only";

import { BOT_USERNAME } from "./accountRules";
import { db } from "./db";

/**
 * Which Telegram bot customers talk to. «Castler Uylar» — the customers' own
 * bot — once a founder connects it in the Castler app (Sozlamalar → AI
 * agentlar, saved as 'uylar' in ai_agent_bots); until then the team's
 * @castler_salesbot, as before. Read at most once a minute.
 */
export interface CustomerBot {
  username: string;
  token: string | null;
}

const FALLBACK = (): CustomerBot => ({ username: BOT_USERNAME, token: process.env.TELEGRAM_BOT_TOKEN ?? null });

let cache: { at: number; bot: CustomerBot } | null = null;

export async function customerBot(): Promise<CustomerBot> {
  if (cache && Date.now() - cache.at < 60_000) return cache.bot;
  const service = db();
  let bot = FALLBACK();
  if (service) {
    const { data, error } = await service.from("ai_agent_bots").select("username, token").eq("agent", "uylar").maybeSingle();
    if (!error && data?.username && data.token) bot = { username: data.username as string, token: data.token as string };
  }
  cache = { at: Date.now(), bot };
  return bot;
}
