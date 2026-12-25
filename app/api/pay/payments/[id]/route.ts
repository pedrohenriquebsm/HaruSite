import { NextResponse } from "next/server";
import {
  mpPaymentUrl,
  mpRequest,
  PayError,
  payErrorBody,
  webhookAccessToken,
} from "@/app/_lib/pay";
import { reconcilePayment } from "@/app/_lib/orderReconcile";
import { currentCustomerSession } from "@/app/_lib/customerSession";
import { findOrderByPaymentId } from "@/app/_lib/store";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await currentCustomerSession().catch(() => null);
  if (!session) {
    return NextResponse.json({ ok: false, error: "auth" }, { status: 401, headers: NO_STORE });
  }
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ ok: false, error: "unknown" }, { status: 404, headers: NO_STORE });
  }
  const order = await findOrderByPaymentId(id);
  if (!order || order.customerId !== session.customer.id) {
    return NextResponse.json({ ok: false, error: "unknown" }, { status: 404, headers: NO_STORE });
  }
  const token = webhookAccessToken();
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "missing_credentials" },
      { status: 503, headers: NO_STORE },
    );
  }
  try {
    const payment = await mpRequest("GET", mpPaymentUrl(id), token);
    if (
      String(payment.id ?? "") !== id ||
      String(payment.external_reference || "") !== order.reference
    ) {
      return NextResponse.json({ ok: false, error: "unknown" }, { status: 404, headers: NO_STORE });
    }
    const result = await reconcilePayment(payment);
    if (!result.ok) {
      console.error("pay/payments não conciliou:", id, result.reason);
      const status = result.reason === "update" || result.reason === "create" ? 503 : 422;
      return NextResponse.json({ ok: false, error: "reconcile" }, { status, headers: NO_STORE });
    }
    const latest = (await findOrderByPaymentId(id)) || order;
    return NextResponse.json(
      {
        ok: true,
        id: latest.paymentId || String(payment.id || ""),
        status: latest.paymentStatus,
        status_detail: latest.statusDetail,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof PayError) {
      const headers: Record<string, string> = { ...NO_STORE };
      if (err.retryAfter > 0) headers["Retry-After"] = String(err.retryAfter);
      return NextResponse.json(payErrorBody(err), { status: err.status, headers });
    }
    console.error("pay/payments falhou:", id, err instanceof Error ? err.message : "erro");
    return NextResponse.json({ ok: false, error: "gateway" }, { status: 500, headers: NO_STORE });
  }
}
