import { NextResponse } from "next/server";
import { currentCustomer, documentUrl } from "@/lib/account";

/** A bought plan's document: ?code=114&s=<set>&f=<file name> → a 10-minute download link. Only for its owner. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = Number(params.get("code"));
  const name = params.get("f") ?? "";
  const set = params.get("s") ?? "";
  const customer = await currentCustomer();
  if (!customer) return new NextResponse("Avval kabinetga kiring.", { status: 401 });
  const url = Number.isInteger(code) && name ? await documentUrl(customer, code, set, name) : null;
  if (!url) return new NextResponse("Bu hujjat topilmadi.", { status: 404 });
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
}
