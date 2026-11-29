import "server-only";

import { createHash, randomBytes, randomInt } from "node:crypto";
import { BOT_USERNAME } from "./accountRules";

/**
 * One-time login and session tokens. Only sha256(token) is ever stored; the
 * hash must match the Castler app's bot (castler lib/uylarLoginRules.ts).
 */
export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");
/** 32 characters of A–Z a–z 0–9 - _: fits a Telegram start parameter with the uylar_ prefix. */
export const newToken = (): string => randomBytes(24).toString("base64url");
export const loginCode = (): string => String(randomInt(1000, 10000));
export const telegramLoginUrl = (token: string): string => `https://t.me/${BOT_USERNAME}?start=uylar_${token}`;
