import { createHash, randomUUID } from "node:crypto";
import { credentialState, mpRequest, MP_PAYMENTS, PayError } from "./pay";
import { HttpError } from "./http";
import { db } from "./db";
import { recordOrderEvent } from "./orderEvents";
import { findOrderById, type OrderRecord } from "./store";
import { releaseCouponForOrder } from "./coupons";
import { brl, sendOrderEmail, type OrderEmailKind } from "./email";
import { isPaid } from "./orderStatus";

export type RefundStatus = "pending" | "processing" | "succeeded" | "failed" | "cancelled";
export type RefundActor = "admin" | "system" | "customer";

export interface RefundRecord {
  id: string;
  orderId: string;
  returnId: string;
  paymentId: string;
  amountCents: number;
  status: RefundStatus;
  reason: string;
  idempotencyKey: string;
  mpRefundId: string;
  error: string;
  requestedBy: string;
  createdAt: string;
  updatedAt: string;
  succeededAt: string;
}

interface RefundRow {
  id: string;
  order_id: string;
  return_id: string | null;
  payment_id: string;
  amount_cents: number;
  status: RefundStatus;
  reason: string;
  idempotency_key: string;
  mp_refund_id: string | null;
  error: string;
  requested_by: string;
  created_at: string;
  updated_at: string;
  succeeded_at: string | null;
}

const COLUMNS = `id,order_id,return_id,payment_id,amount_cents,status,reason,idempotency_key,
 mp_refund_id,error,requested_by,created_at,updated_at,succeeded_at`;

function mapRefund(row: RefundRow): RefundRecord {
  return {
    id: row.id,
    orderId: row.order_id,
    returnId: row.return_id ?? "",
    paymentId: row.payment_id,
    amountCents: Number(row.amount_cents ?? 0),
    status: row.status,
    reason: row.reason,
    idempotencyKey: row.idempotency_key,
    mpRefundId: row.mp_refund_id ?? "",
    error: row.error,
    requestedBy: row.requested_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    succeededAt: row.succeeded_at ?? "",
  };
}

export async function listRefundsForOrder(orderId: string): Promise<RefundRecord[]> {
  const rows = await db.all<RefundRow>(
    `SELECT ${COLUMNS} FROM order_refunds WHERE order_id=? ORDER BY created_at DESC`,
    [orderId],
  );
  return rows.map(mapRefund);
}

export async function findRefundById(id: string): Promise<RefundRecord | undefined> {
  const row = await db.first<RefundRow>(
    `SELECT ${COLUMNS} FROM order_refunds WHERE id=?`,
    [id],
  );
  return row ? mapRefund(row) : undefined;
}

async function findRefundByKey(key: string): Promise<RefundRecord | undefined> {
  const row = await db.first<RefundRow>(
    `SELECT ${COLUMNS} FROM order_refunds WHERE idempotency_key=?`,
    [key],
  );
  return row ? mapRefund(row) : undefined;
}

export interface RefundInput {
  order: OrderRecord;
  returnId?: string;
  amountCents: number;
  reason?: string;
  requestedBy?: RefundActor;
  idempotencyKey?: string;
  cancelOrder?: boolean;
  emailKind?: OrderEmailKind;
  extraEmailVariables?: Record<string, string>;
}

function mpIdempotency(key: string) {
  return createHash("sha256").update(`haru-refund:${key}`).digest("hex");
}

function refundErrorCode(error: unknown) {
  if (error instanceof PayError) return `${error.code}${error.detail ? `: ${error.detail}` : ""}`;
  if (error instanceof Error) return error.message;
  return "erro";
}

/**
 * Reembolsa um pagamento pelo Mercado Pago com chave de idempotência persistida
 * em `order_refunds`. O trigger do banco impede que a soma dos reembolsos ativos
 * passe do total do pedido. Uma nova tentativa com a mesma chave reaproveita o
 * registro e a mesma Idempotency-Key no gateway.
 */
export async function refundOrderPayment(input: RefundInput): Promise<RefundRecord> {
  const amount = Math.floor(Number(input.amountCents));
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new HttpError(400, "refund_amount", "Valor do reembolso inválido");
  }
  const order = (await findOrderById(input.order.id)) || input.order;
  if (order.paymentStatus === "charged_back") {
    throw new HttpError(409, "refund_state", "Pedido contestado não pode ser reembolsado por aqui");
  }
  if (!isPaid(order.paymentStatus) && order.paymentStatus !== "refunded") {
    throw new HttpError(409, "refund_state", "Só pedido pago pode ser reembolsado");
  }
  if (!order.paymentId) {
    throw new HttpError(409, "refund_payment", "Pedido sem pagamento no Mercado Pago");
  }
  const remaining = Math.max(0, order.totalCents - order.refundedCents);
  if (amount > remaining) {
    throw new HttpError(409, "refund_limit", "O reembolso passa do valor ainda não reembolsado");
  }

  const key = input.idempotencyKey || `order:${order.id}:${amount}:${randomUUID()}`;
  const existing = await findRefundByKey(key);
  if (existing?.status === "succeeded") return existing;
  if (existing?.status === "processing" || existing?.status === "pending") {
    // Pode ser uma tentativa que caiu no meio: repete a chamada com a mesma
    // Idempotency-Key, o gateway devolve o mesmo reembolso sem cobrar de novo.
  }

  const state = credentialState();
  if (!state.ok) {
    throw new HttpError(503, "refund_config", "Mercado Pago não está configurado para reembolso");
  }

  const at = new Date().toISOString();
  const requestedBy = input.requestedBy || "admin";
  let refundId = existing?.id || "";
  if (refundId) {
    try {
      const retried = await db.run(
        `UPDATE order_refunds SET status='processing',error='',updated_at=? WHERE id=? AND status IN ('pending','processing','failed')`,
        [at, refundId],
      );
      if (retried.changes <= 0) {
        const current = await findRefundById(refundId);
        if (current?.status === "succeeded") return current;
        throw new HttpError(409, "refund_state", "Reembolso já foi processado ou cancelado");
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (String(error).includes("order_refund_limit")) {
        throw new HttpError(409, "refund_limit", "O reembolso passa do valor do pedido");
      }
      throw error;
    }
  } else {
    refundId = randomUUID();
    try {
      await db.run(
        `INSERT INTO order_refunds
         (id,order_id,return_id,payment_id,amount_cents,status,reason,idempotency_key,error,requested_by,created_at,updated_at)
         VALUES (?,?,?,?,?,'processing',?,?,'',?,?,?)`,
        [
          refundId,
          order.id,
          input.returnId || null,
          order.paymentId,
          amount,
          String(input.reason || "").slice(0, 160),
          key.slice(0, 200),
          requestedBy,
          at,
          at,
        ],
      );
    } catch (error) {
      if (String(error).includes("order_refund_limit")) {
        throw new HttpError(409, "refund_limit", "O reembolso passa do valor do pedido");
      }
      if (String(error).includes("UNIQUE")) {
        const raced = await findRefundByKey(key.slice(0, 200));
        if (raced?.status === "succeeded") return raced;
        if (raced) {
          refundId = raced.id;
          await db.run(
            `UPDATE order_refunds SET status='processing',error='',updated_at=? WHERE id=? AND status IN ('pending','processing','failed')`,
            [at, refundId],
          );
        } else {
          throw error;
        }
      } else {
        throw error;
      }
    }
  }

  let result: Record<string, unknown>;
  try {
    result = await mpRequest(
      "POST",
      `${MP_PAYMENTS}/${encodeURIComponent(order.paymentId)}/refunds`,
      state.token,
      { amount: amount / 100 },
      mpIdempotency(key),
    );
  } catch (error) {
    const message = refundErrorCode(error).slice(0, 300);
    await db
      .run(
        `UPDATE order_refunds SET status='failed',error=?,updated_at=? WHERE id=? AND status='processing'`,
        [message, new Date().toISOString(), refundId],
      )
      .catch(() => undefined);
    if (error instanceof PayError) {
      const status = error.status >= 500 ? error.status : error.status === 429 ? 429 : 400;
      throw new HttpError(status, error.code || "refund", error.detail || "Falha no reembolso");
    }
    throw new HttpError(502, "refund_gateway", "Falha ao reembolsar no Mercado Pago");
  }

  const remoteStatus = String(result.status || "").toLowerCase();
  if (["rejected", "cancelled", "canceled", "failed"].includes(remoteStatus)) {
    const message = `Mercado Pago recusou o reembolso (${remoteStatus})`;
    await db.run(
      `UPDATE order_refunds SET status='failed',error=?,updated_at=? WHERE id=?`,
      [message, new Date().toISOString(), refundId],
    );
    throw new HttpError(409, "refund_rejected", message);
  }

  const doneAt = new Date().toISOString();
  const mpRefundId = result.id != null ? String(result.id) : "";
  // Marca o reembolso como concluído e atualiza o pedido na mesma transação:
  // se a gravação falhar no meio, uma nova tentativa com a mesma
  // Idempotency-Key recupera o reembolso no gateway e repete este lote.
  try {
    await db.batch([
      {
        sql: `UPDATE orders SET
                refunded_cents=refunded_cents+?,
                payment_status=CASE WHEN COALESCE(refunded_cents,0)+? >= total_cents THEN 'refunded' ELSE payment_status END,
                shipping_status=CASE WHEN ?=1 AND COALESCE(refunded_cents,0)+? >= total_cents THEN 'cancelled' ELSE shipping_status END,
                cancelled_at=CASE WHEN ?=1 THEN COALESCE(cancelled_at,?) ELSE cancelled_at END,
                updated_at=?
              WHERE id=? AND refunded_cents+? <= total_cents`,
        params: [
          amount,
          amount,
          input.cancelOrder ? 1 : 0,
          amount,
          input.cancelOrder ? 1 : 0,
          doneAt,
          doneAt,
          order.id,
          amount,
        ],
      },
      {
        sql: `UPDATE order_refunds
              SET status='succeeded',mp_refund_id=?,error='',updated_at=?,succeeded_at=COALESCE(succeeded_at,?)
              WHERE id=?`,
        params: [mpRefundId, doneAt, doneAt, refundId],
      },
    ]);
  } catch (error) {
    if (String(error).includes("order_refund_limit")) {
      throw new HttpError(409, "refund_limit", "O reembolso passa do valor do pedido");
    }
    throw error;
  }

  const updated = (await findOrderById(order.id)) || order;
  const full = updated.refundedCents >= updated.totalCents;
  if (full) {
    await releaseCouponForOrder(order.id, "refunded", order.reference).catch(() => undefined);
  }
  await recordOrderEvent({
    orderId: order.id,
    type: "refund",
    actor: requestedBy === "customer" ? "customer" : requestedBy === "admin" ? "admin" : "system",
    message: `${brl(amount)} reembolsado${full ? " (total)" : ""}`,
    metadata: {
      refundId,
      amountCents: amount,
      mpRefundId,
      returnId: input.returnId || null,
      totalRefundedCents: updated.refundedCents,
    },
  });
  if (input.cancelOrder && full) {
    await recordOrderEvent({
      orderId: order.id,
      type: "cancel",
      actor: requestedBy === "customer" ? "customer" : requestedBy === "admin" ? "admin" : "system",
      message: "Pedido cancelado",
      metadata: { returnId: input.returnId || null },
    });
  }

  const kind = input.emailKind || "refunded";
  const extra = {
    VALOR_REEMBOLSADO: brl(amount),
    ...(input.extraEmailVariables || {}),
  };
  await sendOrderEmail(kind, updated, {
    extraVariables: extra,
    dedupeSuffix: refundId.slice(0, 8),
  }).catch((error) => console.error("Falha ao enviar e-mail de reembolso:", error));

  return (await findRefundById(refundId))!;
}
