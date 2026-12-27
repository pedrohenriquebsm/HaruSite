import { NextResponse } from "next/server";
import { originOk } from "@/app/_lib/pay";
import { findRecoveryByToken, markRecoveryOpened } from "@/app/_lib/cartRecovery";
import { clientIp, hashedRateKey, rateLimit, tooManyRequests } from "@/app/_lib/rateLimit";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  const limited = await rateLimit(
    hashedRateKey("recovery", clientIp(request)),
    30,
    10 * 60_000,
  );
  if (!limited.ok) return tooManyRequests("rate", limited.retryAfter);
  const { token } = await context.params;
  const recovery = await findRecoveryByToken(token);
  if (!recovery) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: NO_STORE });
  }
  if (!["active", "recovered"].includes(recovery.status)) {
    return NextResponse.json(
      { ok: false, error: recovery.status === "expired" ? "expired" : "unavailable" },
      { status: 410, headers: NO_STORE },
    );
  }
  await markRecoveryOpened(recovery.id);
  return NextResponse.json(
    {
      ok: true,
      status: recovery.status,
      items: recovery.items.map((item) => ({
        slug: item.slug,
        qty: item.qty,
        title: item.title,
        priceCents: item.priceCents,
      })),
    },
    { headers: NO_STORE },
  );
}
