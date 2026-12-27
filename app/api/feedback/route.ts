import { NextResponse } from "next/server";
import { originOk } from "@/app/_lib/pay";
import { jsonError } from "@/app/_lib/http";
import { verifyEmailPurpose } from "@/app/_lib/emailLinks";
import { findOrderByReference } from "@/app/_lib/store";
import { saveFeedback } from "@/app/_lib/feedback";
import { clientIp, hashedRateKey, rateLimit, tooManyRequests } from "@/app/_lib/rateLimit";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  const limited = await rateLimit(
    hashedRateKey("feedback", clientIp(request)),
    20,
    10 * 60_000,
  );
  if (!limited.ok) return tooManyRequests("rate", limited.retryAfter);
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ ok: false, error: "feedback" }, { status: 400, headers: NO_STORE });
    }
    const reference = String(body.reference || "").trim().slice(0, 80);
    const token = String(body.token || "").trim();
    if (!reference || !token) {
      return NextResponse.json({ ok: false, error: "token" }, { status: 400, headers: NO_STORE });
    }
    const order = await findOrderByReference(reference);
    if (!order || !verifyEmailPurpose("feedback", order.id, token)) {
      return NextResponse.json({ ok: false, error: "token" }, { status: 403, headers: NO_STORE });
    }
    const feedback = await saveFeedback({
      orderId: order.id,
      customerId: order.customerId,
      rating: body.rating,
      comment: body.comment,
    });
    return NextResponse.json({ ok: true, feedback }, { headers: NO_STORE });
  } catch (error) {
    return jsonError(error);
  }
}
