import { NextResponse } from "next/server";
import { currentCustomerSession } from "@/app/_lib/customerSession";
import { originOk } from "@/app/_lib/pay";
import { clientIp, rateLimit, tooManyRequests, hashedRateKey } from "@/app/_lib/rateLimit";
import { jsonError } from "@/app/_lib/http";
import { findOrderForCustomer } from "@/app/_lib/store";
import {
  createReturnRequest,
  listOrderReturns,
  updateReturnTracking,
} from "@/app/_lib/returns";

const NO_STORE = { "Cache-Control": "no-store" };

async function loadOrder(reference: string) {
  const session = await currentCustomerSession().catch(() => null);
  if (!session) return { response: NextResponse.json({ ok: false, error: "auth" }, { status: 401, headers: NO_STORE }) };
  const order = await findOrderForCustomer(
    reference,
    session.customer.id,
    session.customer.email,
  );
  if (!order) {
    return { response: NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: NO_STORE }) };
  }
  return { session, order };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  const { reference } = await context.params;
  const loaded = await loadOrder(reference);
  if ("response" in loaded) return loaded.response!;
  const returns = await listOrderReturns(loaded.order.id);
  return NextResponse.json({ ok: true, returns }, { headers: NO_STORE });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  const limited = await rateLimit(
    hashedRateKey("return", `${clientIp(request)}`),
    20,
    10 * 60_000,
  );
  if (!limited.ok) return tooManyRequests("rate", limited.retryAfter);
  const { reference } = await context.params;
  const loaded = await loadOrder(reference);
  if ("response" in loaded) return loaded.response!;
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ ok: false, error: "return" }, { status: 400, headers: NO_STORE });
    }
    const created = await createReturnRequest(loaded.order, body, {
      customerId: loaded.session!.customer.id,
      requestedBy: "customer",
    });
    return NextResponse.json({ ok: true, return: created }, { headers: NO_STORE });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  const limited = await rateLimit(
    hashedRateKey("return-track", `${clientIp(request)}`),
    30,
    10 * 60_000,
  );
  if (!limited.ok) return tooManyRequests("rate", limited.retryAfter);
  const { reference } = await context.params;
  const loaded = await loadOrder(reference);
  if ("response" in loaded) return loaded.response!;
  try {
    const body = (await request.json().catch(() => null)) as {
      returnId?: unknown;
      returnTracking?: unknown;
    } | null;
    const returnId = String(body?.returnId || "");
    if (!returnId) {
      return NextResponse.json({ ok: false, error: "return" }, { status: 400, headers: NO_STORE });
    }
    const updated = await updateReturnTracking(
      loaded.order.id,
      returnId,
      String(body?.returnTracking || ""),
    );
    return NextResponse.json({ ok: true, return: updated }, { headers: NO_STORE });
  } catch (error) {
    return jsonError(error);
  }
}
