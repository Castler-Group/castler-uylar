import { NextResponse } from "next/server";
import { currentCustomer } from "@/lib/account";

/** Who is signed in — for filling in the request form. 401 when nobody. */
export async function GET() {
  const customer = await currentCustomer();
  const headers = { "Cache-Control": "private, no-store" };
  if (!customer) return NextResponse.json({ signedIn: false }, { status: 401, headers });
  return NextResponse.json({ signedIn: true, name: customer.name, phone: customer.phone }, { headers });
}
