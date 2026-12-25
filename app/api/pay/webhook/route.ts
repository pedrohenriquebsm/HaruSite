import { NextResponse } from "next/server";
import {
  mpPaymentUrl,
  mpRequest,
  PayError,
  webhookAccessToken,
  webhookTrusted,
} from "@/app/_lib/pay";
import { reconcilePayment } from "@/app/_lib/orderReconcile";

const NO_STORE = { "Cache-Control": "no-store" };

function queryPaymentId(request: Request) {
  const url = new URL(request.url);
  return String(url.searchParams.get("data.id") || url.searchParams.get("id") || "").trim();
}

function bodyPaymentId(data: Record<string, unknown>) {
  const nested = data.data;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const id = (nested as { id?: unknown }).id;
    if (id != null && typeof id !== "object") return String(id).trim();
  }
  const top = data.id;
  if (top != null && typeof top !== "object") return String(top).trim();
  return "";
}

function isPaymentEvent(request: Request, data: Record<string, unknown>) {
  const type = typeof data.type === "string" ? data.type.trim().toLowerCase() : "";
  const url = new URL(request.url);
  const topic = (url.searchParams.get("topic") || url.searchParams.get("type") || "")
    .trim()
    .toLowerCase();
  if (type && type !== "payment") return false;
  if (!type && topic && topic !== "payment") return false;
  return true;
}

async function sync(request: Request, data: Record<string, unknown>) {
  if (!isPaymentEvent(request, data)) {
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  const bodyId = bodyPaymentId(data);
  const paymentId = (queryPaymentId(request) || bodyId).replace(/\D/g, "");
  if (!paymentId) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  if (!webhookTrusted(request, bodyId)) {
    return NextResponse.json({ ok: false, error: "signature" }, { status: 401, headers: NO_STORE });
  }
  const token = webhookAccessToken();
  if (!token) {
    console.error("pay/webhook sem MP_ACCESS_TOKEN configurado");
    return NextResponse.json(
      { ok: false, error: "missing_credentials" },
      { status: 503, headers: NO_STORE },
    );
  }
  try {
    const payment = await mpRequest("GET", mpPaymentUrl(paymentId), token);
    const result = await reconcilePayment(payment);
    if (!result.ok) {
      console.error("pay/webhook não conciliou:", paymentId, result.reason);
      return NextResponse.json(
        { ok: false, error: "reconcile" },
        { status: 422, headers: NO_STORE },
      );
    }
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    const headers: Record<string, string> = { ...NO_STORE };
    let status = 500;
    if (err instanceof PayError) {
      if (err.retryAfter > 0) headers["Retry-After"] = String(err.retryAfter);
      status = err.status === 429 ? 503 : err.status >= 500 ? err.status : 502;
    }
    console.error(
      "pay/webhook falhou:",
      paymentId,
      err instanceof Error ? err.message : "erro",
    );
    return NextResponse.json({ ok: false, error: "gateway" }, { status, headers });
  }
}

export async function POST(request: Request) {
  const parsed = await request.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json(
      { ok: false, error: "json" },
      { status: 400, headers: NO_STORE },
    );
  }
  return sync(request, parsed as Record<string, unknown>);
}

export async function GET() {
  return NextResponse.json(
    { ok: false, error: "method" },
    { status: 405, headers: { ...NO_STORE, Allow: "POST" } },
  );
}
