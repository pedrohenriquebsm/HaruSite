import { NextResponse } from "next/server";
import { isAdmin } from "@/app/_lib/adminAuth";
import { processDueEmails } from "@/app/_lib/emailJobs";
import { originOk } from "@/app/_lib/pay";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "auth" }, { status: 401, headers: NO_STORE });
  }
  try {
    const url = new URL(request.url);
    const rawLimit = Number(url.searchParams.get("limit") || 50);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(200, Math.floor(rawLimit)))
      : 50;
    const result = await processDueEmails({ limit });
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    console.error(
      "Falha ao processar e-mails pelo admin:",
      error instanceof Error ? error.message : "erro",
    );
    return NextResponse.json({ ok: false, error: "server" }, { status: 500, headers: NO_STORE });
  }
}
