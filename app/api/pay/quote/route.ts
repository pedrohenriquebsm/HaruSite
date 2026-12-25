import { NextResponse } from "next/server";
import { credentialState, originOk, PayError, payErrorBody, quoteOrder } from "@/app/_lib/pay";
import { errorBody, HttpError } from "@/app/_lib/http";
import {
  catalogQuoteItems,
  normalizeCep,
  selectedShipping,
  type ShippingRate,
} from "@/app/_lib/shipping";
import { clientIp, rateLimit, tooManyRequests } from "@/app/_lib/rateLimit";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  const limited = await rateLimit(`pay-quote:${clientIp(request)}`, 60, 60_000);
  if (!limited.ok) return tooManyRequests("rate", limited.retryAfter);
  const data = (await request.json().catch(() => null)) as
    | {
        items?: unknown;
        coupon?: unknown;
        shipping?: { cep?: unknown; uf?: unknown; serviceId?: unknown } | null;
      }
    | null;
  if (!data) return NextResponse.json({ ok: false, error: "payer" }, { status: 400 });
  try {
    const state = credentialState();
    const base = quoteOrder(data.items, String(data.coupon || ""), Boolean(state.live));
    let rate: ShippingRate | null = null;
    if (data.shipping && typeof data.shipping === "object") {
      const cep = normalizeCep(data.shipping.cep);
      const uf = String(data.shipping.uf || "").toUpperCase().slice(0, 2);
      rate = await selectedShipping(
        cep,
        uf,
        catalogQuoteItems(base.lines),
        String(data.shipping.serviceId || ""),
      );
    }
    const order = rate
      ? quoteOrder(data.items, String(data.coupon || ""), Boolean(state.live), rate.priceCents)
      : base;
    return NextResponse.json({
      ok: true,
      subtotal: order.subtotal,
      discount: order.discount,
      shipping: order.shipping,
      shippingName: rate ? (rate.company ? `${rate.company} ${rate.name}` : rate.name) : "",
      total: order.total,
      ...(order.coupon ?? {}),
    }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof PayError) {
      return NextResponse.json(payErrorBody(err), { status: err.status });
    }
    if (err instanceof HttpError) {
      return NextResponse.json(errorBody(err), { status: err.status });
    }
    return NextResponse.json({ ok: false, error: "gateway" }, { status: 500 });
  }
}
