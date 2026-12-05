import { NextResponse } from "next/server";
import { currentCustomer } from "@/lib/account";
import { acceptInvite } from "@/lib/authors";

/**
 * «Taklifni qabul qilish»: the signed-in customer accepts a partner
 * architect's invite (POST { code }). → { status: "ok" | "invalid" | "taken" }, 401 when signed out.
 */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const customer = await currentCustomer();
  if (!customer) return NextResponse.json({ status: "signed_out" }, { status: 401, headers });
  const body = (await request.json().catch(() => ({}))) as { code?: unknown };
  const status = await acceptInvite(typeof body.code === "string" ? body.code : "", customer.id);
  return NextResponse.json({ status }, { status: status === "ok" ? 200 : 400, headers });
}
