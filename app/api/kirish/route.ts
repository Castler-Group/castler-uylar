import { NextResponse } from "next/server";
import { endSession, pollLogin, sessionCookie, startLogin } from "@/lib/account";

/**
 * Signing in through Telegram (see lib/accountRules.ts):
 *   POST   → a new login: { token, code, url } — the page opens url (t.me/…) and shows the code
 *   GET ?t → { status: "pending" | "expired" | "ok" }; "ok" also sets the session cookie
 *   DELETE → signs this browser out
 */

// Best-effort flood guard per server instance: 15 new logins / 10 min / IP.
const recent = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  hits.push(now);
  recent.set(ip, hits);
  return hits.length > 15;
}

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (tooMany(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: noStore });
  const body = (await request.json().catch(() => ({}))) as { locale?: string };
  const login = await startLogin(body.locale === "ru" ? "ru" : "uz");
  if (!login) return NextResponse.json({ error: "unavailable" }, { status: 503, headers: noStore });
  return NextResponse.json(login, { headers: noStore });
}

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const result = await pollLogin(token);
  if (result.status !== "ok") return NextResponse.json({ status: result.status }, { headers: noStore });
  const res = NextResponse.json({ status: "ok" }, { headers: noStore });
  res.cookies.set(sessionCookie(result.session));
  return res;
}

export async function DELETE() {
  await endSession();
  const res = NextResponse.json({ ok: true }, { headers: noStore });
  res.cookies.set({ ...sessionCookie(""), maxAge: 0 });
  return res;
}
