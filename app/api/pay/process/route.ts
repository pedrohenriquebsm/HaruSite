import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import {
  addressReady,
  cleanAddress,
  credentialState,
  idempotencyKey,
  MP_PAYMENTS,
  mpRequest,
  originOk,
  parseOrderItems,
  PayError,
  payErrorBody,
  paymentBody,
  priceOrder,
  referenceForKey,
  type Address,
} from "@/app/_lib/pay";
import { errorBody, HttpError } from "@/app/_lib/http";
import { isPaidStatus } from "@/app/_lib/orderReconcile";
import { analyticsSessionId } from "@/app/_lib/analyticsSession";
import { currentCustomerSession } from "@/app/_lib/customerSession";
import {
  createOrder,
  findOrderByPaymentId,
  findOrderByReference,
  updateOrderPayment,
} from "@/app/_lib/store";
import { sendOrderEmail } from "@/app/_lib/email";
import {
  catalogQuoteItems,
  quoteSnapshot,
  selectedShipping,
} from "@/app/_lib/shipping";
import {
  freeShippingApplies,
  getFreeShippingThreshold,
  normalizeCouponCode,
  releaseCouponForOrder,
  reserveCoupon,
  resolveCoupon,
  syncCouponForOrder,
} from "@/app/_lib/coupons";
import { clientIp, rateLimit, tooManyRequests } from "@/app/_lib/rateLimit";
import { markRecoveryForOrder } from "@/app/_lib/cartRecovery";

function storedLines(raw: string) {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function sameLines(
  stored: unknown[],
  expected: { id: string; quantity: number; unit_price: number }[],
) {
  if (stored.length !== expected.length) return false;
  const byId = new Map<string, { quantity: number; cents: number }>();
  for (const raw of stored) {
    if (!raw || typeof raw !== "object") return false;
    const item = raw as Record<string, unknown>;
    const id = String(item.id || "");
    if (!id || byId.has(id)) return false;
    byId.set(id, {
      quantity: Number(item.quantity),
      cents: Math.round(Number(item.unit_price) * 100),
    });
  }
  return expected.every((line) => {
    const item = byId.get(line.id);
    return Boolean(
      item &&
        item.quantity === line.quantity &&
        item.cents === Math.round(line.unit_price * 100),
    );
  });
}

function sameAddress(
  storedJson: string,
  address: Address,
  storedName: string,
  storedWhatsapp: string,
) {
  try {
    const stored = JSON.parse(storedJson) as Record<string, unknown>;
    const fields = ["cep", "street", "number", "complement", "district", "city", "uf"] as const;
    return (
      fields.every((field) => String(stored[field] ?? "") === String(address[field] ?? "")) &&
      storedName === address.name &&
      storedWhatsapp === address.whatsapp
    );
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  }
  const limited = await rateLimit(`pay-process:${clientIp(request)}`, 20, 10 * 60_000);
  if (!limited.ok) return tooManyRequests("rate", limited.retryAfter);
  const session = await currentCustomerSession().catch(() => null);
  if (!session) {
    return NextResponse.json({ ok: false, error: "auth" }, { status: 401 });
  }
  const customer = session.customer;
  const data = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data) return NextResponse.json({ ok: false, error: "payer" }, { status: 400 });

  const state = credentialState();
  if (!state.ok) {
    return NextResponse.json({ ok: false, error: state.error }, { status: 503 });
  }

  const key = idempotencyKey(data.idempotencyKey);
  const reference = referenceForKey(key);
  const notice = state.publicBase ? `${state.publicBase}/api/pay/webhook` : "";
  let reservedReference = "";
  try {
    const shippingInput =
      data.shipping && typeof data.shipping === "object"
        ? (data.shipping as Record<string, unknown>)
        : {};
    const serviceId = String(shippingInput.serviceId || "");
    if (!serviceId) throw new PayError("shipping");

    const rawAddress =
      data.address && typeof data.address === "object"
        ? (data.address as Record<string, unknown>)
        : {};
    const address = cleanAddress({
      ...rawAddress,
      whatsapp: data.whatsapp || rawAddress.whatsapp,
    });
    if (!addressReady(address)) throw new PayError("address");

    const couponCode = normalizeCouponCode(data.coupon);
    const parsedItems = parseOrderItems(data.items);

    // A mesma chave de idempotência devolve o mesmo pedido, mesmo se a resposta
    // anterior se perdeu no caminho. Não revalida disponibilidade do cupom:
    // um cupom que expirou depois do primeiro envio ainda deve fazer replay.
    const existing = await findOrderByReference(reference);
    if (existing) {
      if (existing.customerId !== customer.id || existing.live !== state.live) {
        throw new PayError("idempotency", 409);
      }
      if (
        existing.shippingService !== serviceId ||
        existing.subtotalCents !== parsedItems.subtotalCents ||
        existing.coupon !== couponCode ||
        !sameLines(storedLines(existing.itemsJson), parsedItems.lines) ||
        !sameAddress(existing.addressJson, address, existing.name, existing.whatsapp)
      ) {
        throw new PayError("idempotency", 409);
      }
      if (existing.paymentId) {
        return NextResponse.json({
          ok: true,
          id: existing.paymentId,
          status: existing.paymentStatus,
          status_detail: existing.statusDetail,
          reference,
          live: existing.live,
        });
      }
    }

    const resolvedCoupon = existing
      ? null
      : await resolveCoupon({
          code: couponCode,
          subtotalCents: parsedItems.subtotalCents,
          customerId: customer.id,
          email: customer.email,
        });

    const rate = await selectedShipping(
      address.cep,
      address.uf,
      catalogQuoteItems(parsedItems.lines),
      serviceId,
      true,
    );
    const snapshot = quoteSnapshot(rate);
    const threshold = await getFreeShippingThreshold();
    const thresholdFree = freeShippingApplies(parsedItems.subtotalCents, threshold);
    const chargedShippingCents = thresholdFree ? 0 : rate.priceCents;

    const order = priceOrder(
      data.items,
      chargedShippingCents,
      resolvedCoupon
        ? {
            code: resolvedCoupon.code,
            kind: resolvedCoupon.kind,
            value: resolvedCoupon.value,
            discountCents: resolvedCoupon.discountCents,
          }
        : null,
    );
    const orderId = randomUUID();
    if (resolvedCoupon) {
      await reserveCoupon({
        couponId: resolvedCoupon.id,
        orderId,
        orderReference: reference,
        customerId: customer.id,
        email: customer.email,
        code: resolvedCoupon.code,
        discountCents: Math.round(order.discount * 100),
      });
      reservedReference = reference;
    }

    const form =
      data.formData && typeof data.formData === "object"
        ? (data.formData as Record<string, unknown>)
        : {};
    const sessionKey = analyticsSessionId(request);
    const shippingName = rate.company ? `${rate.company} ${rate.name}` : rate.name;
    const body = paymentBody(form, order, customer.email, address, reference, notice, {
      customer_id: customer.id,
      session_id: sessionKey,
      shipping_service: rate.serviceId,
      shipping_name: shippingName,
      shipping_quote: JSON.stringify(snapshot),
      address_complement: address.complement,
    });
    let payment: Record<string, unknown>;
    try {
      payment = await mpRequest("POST", MP_PAYMENTS, state.token, body, key);
    } catch (error) {
      if (reservedReference) {
        await releaseCouponForOrder(orderId, "checkout_failed", reservedReference).catch(() => undefined);
      }
      throw error;
    }
    reservedReference = "";
    const paymentId = payment.id != null ? String(payment.id) : "";
    if (!/^\d+$/.test(paymentId)) throw new PayError("gateway", 502);
    const paymentStatus = String(payment.status || "pending");
    const statusDetail = String(payment.status_detail || "");
    const orderLive = typeof payment.live_mode === "boolean" ? payment.live_mode : state.live;
    let finalStatus = paymentStatus;
    let finalDetail = statusDetail;
    let finalLive = orderLive;
    try {
      const current = await findOrderByReference(reference);
      if (current) {
        if (
          current.customerId !== customer.id ||
          (current.paymentId && current.paymentId !== paymentId)
        ) {
          throw new PayError("idempotency", 409);
        }
        if (!current.paymentId) {
          await updateOrderPayment(
            { reference },
            paymentStatus,
            statusDetail,
            paymentId,
            current.paymentStatus,
          );
        }
        const saved = await findOrderByReference(reference);
        if (saved) {
          finalStatus = saved.paymentStatus;
          finalDetail = saved.statusDetail;
          finalLive = saved.live;
          await syncCouponForOrder(saved).catch(() => undefined);
          if (saved.paymentStatus !== "rejected" && saved.paymentStatus !== "cancelled") {
            await markRecoveryForOrder({
              customerId: saved.customerId,
              email: saved.email,
              orderId: saved.id,
            }).catch(() => undefined);
          }
        }
      } else {
        await createOrder({
          id: orderId,
          reference,
          paymentId,
          email: customer.email,
          whatsapp: address.whatsapp,
          name: address.name,
          address,
          items: order.lines,
          subtotalCents: parsedItems.subtotalCents,
          discountCents: Math.round(order.discount * 100),
          shippingCents: order.shipping_cents,
          shippingService: rate.serviceId,
          shippingName,
          shippingQuoteJson: JSON.stringify(snapshot),
          totalCents: order.total_cents,
          paymentStatus,
          statusDetail,
          live: orderLive,
          sessionId: sessionKey,
          coupon: order.coupon?.code || "",
          customerId: customer.id,
        });
        const created = await findOrderByReference(reference);
        if (created) {
          await syncCouponForOrder(created).catch(() => undefined);
          if (created.paymentStatus !== "rejected" && created.paymentStatus !== "cancelled") {
            await markRecoveryForOrder({
              customerId: created.customerId,
              email: created.email,
              orderId: created.id,
            }).catch(() => undefined);
          }
        }
      }
    } catch (error) {
      if (error instanceof PayError) throw error;
      const saved =
        (await findOrderByPaymentId(paymentId).catch(() => undefined)) ||
        (await findOrderByReference(reference).catch(() => undefined));
      if (saved) {
        finalStatus = saved.paymentStatus;
        finalDetail = saved.statusDetail;
        finalLive = saved.live;
        await syncCouponForOrder(saved).catch(() => undefined);
      } else {
        console.error(
          "pay/process: falha ao gravar pedido",
          reference,
          error instanceof Error ? error.message : "erro",
        );
      }
    }
    after(async () => {
      try {
        const savedOrder = await findOrderByReference(reference);
        if (!savedOrder) return;
        if (isPaidStatus(savedOrder.paymentStatus)) {
          await sendOrderEmail("paid", savedOrder);
        } else if (savedOrder.paymentStatus === "pending" || savedOrder.paymentStatus === "in_process") {
          await sendOrderEmail("received", savedOrder);
        }
      } catch (error) {
        console.error("Falha ao enviar e-mail do pedido:", error);
      }
    });
    return NextResponse.json({
      ok: true,
      id: paymentId,
      status: finalStatus,
      status_detail: finalDetail,
      reference,
      live: finalLive,
    });
  } catch (err) {
    if (reservedReference) {
      await releaseCouponForOrder("", "checkout_failed", reservedReference).catch(() => undefined);
    }
    if (err instanceof PayError) {
      console.warn("pay/process recusado:", err.code, err.detail);
      return NextResponse.json(payErrorBody(err), {
        status: err.status,
        headers: err.retryAfter > 0 ? { "Retry-After": String(err.retryAfter) } : undefined,
      });
    }
    if (err instanceof HttpError) {
      console.warn("pay/process recusado:", err.status, err.code);
      return NextResponse.json(errorBody(err), { status: err.status });
    }
    console.error("pay/process falhou:", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: "gateway" }, { status: 500 });
  }
}
