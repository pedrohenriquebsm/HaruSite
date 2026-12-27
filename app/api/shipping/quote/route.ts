import { NextResponse } from "next/server";
import { jsonError } from "@/app/_lib/http";
import { originOk } from "@/app/_lib/pay";
import { clientIp, rateLimit, tooManyRequests } from "@/app/_lib/rateLimit";
import { normalizeCep, quoteShipping, validateQuoteItems } from "@/app/_lib/shipping";
import { freeShippingApplies, getFreeShippingThreshold } from "@/app/_lib/coupons";
import { getProduct } from "@/app/_data/products";

export async function POST(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  }
  const limited = await rateLimit(`shipping-quote:${clientIp(request)}`, 60, 60_000);
  if (!limited.ok) return tooManyRequests("rate", limited.retryAfter);
  const data = (await request.json().catch(() => null)) as
    | { cep?: unknown; uf?: unknown; items?: unknown }
    | null;
  if (!data) return NextResponse.json({ ok: false, error: "json" }, { status: 400 });
  try {
    const cep = normalizeCep(data.cep);
    const uf = String(data.uf || "").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 2);
    const items = validateQuoteItems(data.items);
    const subtotalCents = items.reduce((sum, item) => {
      const product = getProduct(item.slug);
      return sum + (product ? Math.round(product.price * 100) : 0) * item.quantity;
    }, 0);
    const thresholdCents = await getFreeShippingThreshold();
    const freeShipping = freeShippingApplies(subtotalCents, thresholdCents);
    const quote = await quoteShipping(cep, uf, items);
    const rates = freeShipping
      ? quote.rates.map((rate) => ({ ...rate, priceCents: 0 }))
      : quote.rates;
    return NextResponse.json({
      ok: true,
      ...quote,
      rates,
      freeShipping,
      thresholdCents,
    });
  } catch (error) {
    return jsonError(error);
  }
}
