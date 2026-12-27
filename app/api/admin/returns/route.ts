import { NextResponse } from "next/server";
import { isAdmin } from "@/app/_lib/adminAuth";
import { originOk } from "@/app/_lib/pay";
import { listAdminReturns, getReturnStats } from "@/app/_lib/returns";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  if (!originOk(request, true)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "auth" }, { status: 401, headers: NO_STORE });
  }
  const url = new URL(request.url);
  const [returns, stats] = await Promise.all([
    listAdminReturns({
      status: url.searchParams.get("status") || "",
      kind: url.searchParams.get("kind") || "",
      limit: Number(url.searchParams.get("limit") || 200),
    }),
    getReturnStats(),
  ]);
  return NextResponse.json({ ok: true, returns, stats }, { headers: NO_STORE });
}
