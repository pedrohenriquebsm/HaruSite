import { randomUUID } from "node:crypto";
import { db } from "./db";
import { HttpError } from "./http";
import { recordOrderEvent } from "./orderEvents";
import { findOrderById, type OrderRecord } from "./store";
import { parseOrderItems } from "./orderView";
import { refundOrderPayment } from "./refunds";
import { brl, sendOrderEmail } from "./email";
import { releaseCouponForOrder } from "./coupons";

export const RETURN_WINDOW_DAYS = 7;
export const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60_000;

export type ReturnKind = "cancellation" | "return";
export type ReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "received"
  | "refunded"
  | "closed"
  | "cancelled";

export const ACTIVE_RETURN_STATUSES: ReturnStatus[] = ["requested", "approved", "received"];

export interface ReturnLine {
  id: string;
  title: string;
  quantity: number;
  unitPriceCents: number;
}

export interface OrderReturn {
  id: string;
  orderId: string;
  customerId: string;
  kind: ReturnKind;
  status: ReturnStatus;
  reason: string;
  details: string;
  items: ReturnLine[];
  requestedAmountCents: number;
  approvedAmountCents: number | null;
  returnTracking: string;
  adminNote: string;
  requestedAt: string;
  reviewedAt: string;
  approvedAt: string;
  rejectedAt: string;
  receivedAt: string;
  refundedAt: string;
  closedAt: string;
  cancelledAt: string;
  createdAt: string;
  updatedAt: string;
}

interface ReturnRow {
  id: string;
  order_id: string;
  customer_id: string | null;
  kind: ReturnKind;
  status: ReturnStatus;
  reason: string;
  details: string;
  items_json: string;
  requested_amount_cents: number;
  approved_amount_cents: number | null;
  return_tracking: string;
  admin_note: string;
  requested_at: string;
  reviewed_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  received_at: string | null;
  refunded_at: string | null;
  closed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

const COLUMNS = `id,order_id,customer_id,kind,status,reason,details,items_json,
 requested_amount_cents,approved_amount_cents,return_tracking,admin_note,
 requested_at,reviewed_at,approved_at,rejected_at,received_at,refunded_at,closed_at,
 cancelled_at,created_at,updated_at`;

function parseLines(raw: string): ReturnLine[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => {
        if (!entry || typeof entry !== "object") return null;
        const row = entry as Record<string, unknown>;
        const id = String(row.id || "");
        if (!id) return null;
        return {
          id,
          title: String(row.title || id),
          quantity: Math.max(1, Math.floor(Number(row.quantity) || 1)),
          unitPriceCents: Math.max(0, Math.round(Number(row.unitPriceCents) || 0)),
        };
      })
      .filter((entry): entry is ReturnLine => Boolean(entry));
  } catch {
    return [];
  }
}

function mapReturn(row: ReturnRow): OrderReturn {
  return {
    id: row.id,
    orderId: row.order_id,
    customerId: row.customer_id ?? "",
    kind: row.kind,
    status: row.status,
    reason: row.reason,
    details: row.details,
    items: parseLines(row.items_json),
    requestedAmountCents: Number(row.requested_amount_cents ?? 0),
    approvedAmountCents:
      row.approved_amount_cents == null ? null : Number(row.approved_amount_cents),
    returnTracking: row.return_tracking,
    adminNote: row.admin_note,
    requestedAt: row.requested_at,
    reviewedAt: row.reviewed_at ?? "",
    approvedAt: row.approved_at ?? "",
    rejectedAt: row.rejected_at ?? "",
    receivedAt: row.received_at ?? "",
    refundedAt: row.refunded_at ?? "",
    closedAt: row.closed_at ?? "",
    cancelledAt: row.cancelled_at ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findReturnById(id: string): Promise<OrderReturn | undefined> {
  const row = await db.first<ReturnRow>(
    `SELECT ${COLUMNS} FROM order_returns WHERE id=?`,
    [id],
  );
  return row ? mapReturn(row) : undefined;
}

export async function listOrderReturns(orderId: string): Promise<OrderReturn[]> {
  const rows = await db.all<ReturnRow>(
    `SELECT ${COLUMNS} FROM order_returns WHERE order_id=? ORDER BY created_at DESC`,
    [orderId],
  );
  return rows.map(mapReturn);
}

export interface AdminReturn extends OrderReturn {
  orderReference: string;
  orderEmail: string;
  orderName: string;
  orderTotalCents: number;
  orderRefundedCents: number;
  paymentStatus: string;
  shippingStatus: string;
  orderDeliveredAt: string;
}

interface JoinedReturnRow extends ReturnRow {
  order_reference: string;
  order_email: string;
  order_name: string;
  order_total_cents: number;
  order_refunded_cents: number;
  order_payment_status: string;
  order_shipping_status: string;
  order_delivered_at: string | null;
}

const ADMIN_RETURN_SELECT = `SELECT r.id,r.order_id,r.customer_id,r.kind,r.status,r.reason,r.details,r.items_json,
            r.requested_amount_cents,r.approved_amount_cents,r.return_tracking,r.admin_note,
            r.requested_at,r.reviewed_at,r.approved_at,r.rejected_at,r.received_at,r.refunded_at,
            r.closed_at,r.cancelled_at,r.created_at,r.updated_at,
            o.reference AS order_reference,o.email AS order_email,o.name AS order_name,
            o.total_cents AS order_total_cents,o.refunded_cents AS order_refunded_cents,
            o.payment_status AS order_payment_status,o.shipping_status AS order_shipping_status,
            o.delivered_at AS order_delivered_at
     FROM order_returns r JOIN orders o ON o.id=r.order_id`;

function mapAdminReturn(row: JoinedReturnRow): AdminReturn {
  return {
    ...mapReturn(row),
    orderReference: row.order_reference,
    orderEmail: row.order_email,
    orderName: row.order_name,
    orderTotalCents: Number(row.order_total_cents ?? 0),
    orderRefundedCents: Number(row.order_refunded_cents ?? 0),
    paymentStatus: row.order_payment_status,
    shippingStatus: row.order_shipping_status,
    orderDeliveredAt: row.order_delivered_at ?? "",
  };
}

export async function findAdminReturnById(id: string): Promise<AdminReturn | undefined> {
  const row = await db.first<JoinedReturnRow>(
    `${ADMIN_RETURN_SELECT} WHERE r.id=?`,
    [id],
  );
  return row ? mapAdminReturn(row) : undefined;
}

export async function listAdminReturns(filters: {
  status?: string;
  kind?: string;
  limit?: number;
} = {}): Promise<AdminReturn[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filters.status && filters.status !== "all") {
    where.push("r.status=?");
    params.push(filters.status);
  }
  if (filters.kind && filters.kind !== "all") {
    where.push("r.kind=?");
    params.push(filters.kind);
  }
  const limit = Math.max(1, Math.min(500, Math.floor(filters.limit || 200)));
  const rows = await db.all<JoinedReturnRow>(
    `${ADMIN_RETURN_SELECT}
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY CASE r.status WHEN 'requested' THEN 0 WHEN 'approved' THEN 1 WHEN 'received' THEN 2 ELSE 3 END,
              r.created_at DESC LIMIT ?`,
    [...params, limit],
  );
  return rows.map(mapAdminReturn);
}

export async function getReturnStats(): Promise<Record<string, number>> {
  const rows = await db.all<{ status: string; total: number }>(
    "SELECT status, COUNT(*) AS total FROM order_returns GROUP BY status",
  );
  const stats: Record<string, number> = {
    requested: 0,
    approved: 0,
    rejected: 0,
    received: 0,
    refunded: 0,
    closed: 0,
    cancelled: 0,
    total: 0,
  };
  for (const row of rows) {
    stats[row.status] = Number(row.total ?? 0);
    stats.total += Number(row.total ?? 0);
  }
  return stats;
}

export interface ReturnEligibility {
  canCancel: boolean;
  canReturn: boolean;
  eligibilityNote: string;
  windowEndsAt: string;
  activeReturn: OrderReturn | null;
}

/**
 * Regras de cancelamento (antes do envio) e devolução (7 dias após a entrega,
 * art. 49 do CDC). A janela é contada a partir de delivered_at.
 */
export function returnEligibility(
  order: OrderRecord,
  returns: OrderReturn[],
  now = new Date(),
): ReturnEligibility {
  const activeReturn =
    returns.find((item) => ACTIVE_RETURN_STATUSES.includes(item.status)) || null;
  const alreadyClosed =
    order.paymentStatus === "cancelled" ||
    order.paymentStatus === "refunded" ||
    order.paymentStatus === "charged_back" ||
    order.shippingStatus === "cancelled" ||
    order.refundedCents >= order.totalCents;
  const paid = order.paymentStatus === "approved" || order.paymentStatus === "authorized";
  const cancelableShipping =
    order.shippingStatus === "pending" || order.shippingStatus === "preparing";
  const canCancel = !activeReturn && !alreadyClosed && paid && cancelableShipping;

  const deliveredTime = Date.parse(order.deliveredAt || "");
  const windowEndsAt = Number.isFinite(deliveredTime)
    ? new Date(deliveredTime + RETURN_WINDOW_MS).toISOString()
    : "";
  const withinWindow =
    order.shippingStatus === "delivered" &&
    Number.isFinite(deliveredTime) &&
    now.getTime() <= deliveredTime + RETURN_WINDOW_MS;
  const canReturn = !activeReturn && !alreadyClosed && paid && withinWindow;

  let eligibilityNote = "";
  if (activeReturn) eligibilityNote = "order.return.activeNote";
  else if (canReturn) eligibilityNote = "order.return.window";
  else if (canCancel) eligibilityNote = "order.return.cancellationNote";
  else if (
    order.shippingStatus === "delivered" &&
    Number.isFinite(deliveredTime) &&
    !withinWindow &&
    !alreadyClosed
  ) {
    eligibilityNote = "order.return.expiredNote";
  }
  return { canCancel, canReturn, eligibilityNote, windowEndsAt, activeReturn };
}

export interface ReturnRequestInput {
  kind?: unknown;
  reason?: unknown;
  details?: unknown;
  items?: unknown;
}

function orderLinesForReturn(order: OrderRecord) {
  return parseOrderItems(order).map((item) => ({
    id: String(item.id || ""),
    title: String(item.title || "Item"),
    quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
    unitPriceCents: Math.round(Number(item.unit_price || 0) * 100),
  }));
}

function cleanText(value: unknown, limit: number) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function selectedReturnLines(order: OrderRecord, rawItems: unknown): ReturnLine[] {
  const all = orderLinesForReturn(order);
  if (!Array.isArray(rawItems) || rawItems.length === 0) return all;
  const requested = new Map<string, number>();
  for (const entry of rawItems.slice(0, 50)) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as { id?: unknown; quantity?: unknown; qty?: unknown };
    const id = String(row.id || "");
    if (!id) continue;
    const qty = Math.floor(Number(row.quantity ?? row.qty));
    if (!Number.isFinite(qty) || qty < 1) continue;
    requested.set(id, Math.min(99, (requested.get(id) || 0) + qty));
  }
  if (!requested.size) throw new HttpError(400, "return_items", "Selecione ao menos um item");
  const lines: ReturnLine[] = [];
  for (const item of all) {
    const wanted = requested.get(item.id);
    if (!wanted) continue;
    if (wanted > item.quantity) {
      throw new HttpError(400, "return_items", "Quantidade maior que a do pedido");
    }
    lines.push({ ...item, quantity: wanted });
  }
  if (!lines.length) throw new HttpError(400, "return_items", "Itens não pertencem ao pedido");
  return lines;
}

function returnAmountCents(order: OrderRecord, lines: ReturnLine[]) {
  const remaining = Math.max(0, order.totalCents - order.refundedCents);
  const all = orderLinesForReturn(order);
  const allSelected =
    lines.length === all.length &&
    all.every((item) => lines.some((line) => line.id === item.id && line.quantity === item.quantity));
  const gross = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  const netProducts = Math.max(0, order.subtotalCents - order.discountCents);
  const discounted =
    order.subtotalCents > 0 ? Math.round((gross * netProducts) / order.subtotalCents) : gross;
  const withShipping = allSelected ? discounted + Math.max(0, order.shippingCents) : discounted;
  return Math.max(0, Math.min(remaining, withShipping));
}

export async function createReturnRequest(
  order: OrderRecord,
  input: ReturnRequestInput,
  options: { customerId?: string; requestedBy?: "customer" | "admin" } = {},
): Promise<OrderReturn> {
  const existing = await listOrderReturns(order.id);
  const eligibility = returnEligibility(order, existing);
  const kindRaw = String(input.kind || "");
  const kind: ReturnKind = kindRaw === "cancellation" ? "cancellation" : "return";
  if (kind === "cancellation") {
    if (!eligibility.canCancel) {
      throw new HttpError(409, "return_not_allowed", "Este pedido não pode mais ser cancelado");
    }
  } else if (!eligibility.canReturn) {
    throw new HttpError(409, "return_not_allowed", "Devolução fora do prazo ou indisponível");
  }
  const reason = cleanText(input.reason, 80) || (kind === "cancellation" ? "customer_cancel" : "other");
  const details = cleanText(input.details, 1000);
  const allLines = orderLinesForReturn(order);
  const lines = kind === "cancellation" ? allLines : selectedReturnLines(order, input.items);
  const requestedAmountCents =
    kind === "cancellation"
      ? Math.max(0, order.totalCents - order.refundedCents)
      : returnAmountCents(order, lines);
  const id = randomUUID();
  const at = new Date().toISOString();
  await db.run(
    `INSERT INTO order_returns
     (id,order_id,customer_id,kind,status,reason,details,items_json,requested_amount_cents,
      requested_at,created_at,updated_at)
     VALUES (?,?,?,?,'requested',?,?,?,?,?,?,?)`,
    [
      id,
      order.id,
      options.customerId || order.customerId || null,
      kind,
      reason,
      details,
      JSON.stringify(lines),
      requestedAmountCents,
      at,
      at,
      at,
    ],
  );
  await recordOrderEvent({
    orderId: order.id,
    type: "return_requested",
    actor: options.requestedBy === "admin" ? "admin" : "customer",
    message: kind === "cancellation" ? "Cancelamento solicitado" : "Devolução solicitada",
    metadata: { returnId: id, kind, reason, requestedAmountCents },
  });
  const created = await findReturnById(id);
  if (created) {
    await sendOrderEmail("return_requested", order, {
      dedupeSuffix: id.slice(0, 8),
      extraVariables: {
        TIPO: kind === "cancellation" ? "Cancelamento" : "Devolução",
        VALOR_SOLICITADO: brl(requestedAmountCents),
      },
    }).catch((error) => console.error("Falha ao enviar e-mail de solicitação:", error));
  }
  return created!;
}

export async function updateReturnTracking(
  orderId: string,
  returnId: string,
  tracking: string,
): Promise<OrderReturn> {
  const item = await findReturnById(returnId);
  if (!item || item.orderId !== orderId) {
    throw new HttpError(404, "return", "Solicitação não encontrada");
  }
  if (!["approved", "received"].includes(item.status)) {
    throw new HttpError(409, "return_state", "Código de devolução só pode ser salvo após a aprovação");
  }
  const clean = cleanText(tracking, 120);
  const at = new Date().toISOString();
  await db.run(
    "UPDATE order_returns SET return_tracking=?,updated_at=? WHERE id=?",
    [clean, at, returnId],
  );
  await recordOrderEvent({
    orderId,
    type: "return_status",
    actor: "customer",
    message: "Código de devolução informado",
    metadata: { returnId, returnTracking: clean },
  });
  return (await findReturnById(returnId))!;
}

export type ReturnAction = "approve" | "reject" | "receive" | "refund" | "close" | "cancel";

export interface ReturnActionInput {
  action?: unknown;
  approvedAmountCents?: unknown;
  adminNote?: unknown;
}

function allowedFrom(action: ReturnAction, kind: ReturnKind, status: ReturnStatus) {
  switch (action) {
    case "approve":
      return status === "requested";
    case "reject":
      return status === "requested" || status === "approved";
    case "receive":
      return kind === "return" && status === "approved";
    case "refund":
      return kind === "cancellation" ? status === "approved" : status === "received";
    case "close":
      return status === "refunded" || status === "rejected" || status === "cancelled";
    case "cancel":
      return status === "requested" || status === "approved" || status === "received";
    default:
      return false;
  }
}

export async function applyReturnAction(
  returnId: string,
  input: ReturnActionInput,
): Promise<OrderReturn> {
  const action = String(input.action || "") as ReturnAction;
  if (!["approve", "reject", "receive", "refund", "close", "cancel"].includes(action)) {
    throw new HttpError(400, "action", "Ação inválida");
  }
  const item = await findReturnById(returnId);
  if (!item) throw new HttpError(404, "return", "Solicitação não encontrada");
  const order = await findOrderById(item.orderId);
  if (!order) throw new HttpError(404, "order", "Pedido não encontrado");
  if (!allowedFrom(action, item.kind, item.status)) {
    throw new HttpError(409, "return_state", "Ação não permitida neste estado");
  }
  const at = new Date().toISOString();
  const adminNote =
    input.adminNote !== undefined
      ? cleanText(input.adminNote, 1000)
      : item.adminNote;

  if (action === "approve") {
    let approvedAmount =
      input.approvedAmountCents !== undefined && input.approvedAmountCents !== null && input.approvedAmountCents !== ""
        ? Math.floor(Number(input.approvedAmountCents))
        : item.approvedAmountCents ?? item.requestedAmountCents;
    if (!Number.isInteger(approvedAmount) || approvedAmount < 0) {
      throw new HttpError(400, "return_amount", "Valor aprovado inválido");
    }
    const remaining = Math.max(0, order.totalCents - order.refundedCents);
    // Cancelamento é sempre integral: ignora edição manual do valor.
    approvedAmount = item.kind === "cancellation" ? remaining : Math.min(approvedAmount, remaining);
    await db.run(
      `UPDATE order_returns SET status='approved',approved_amount_cents=?,admin_note=?,
         reviewed_at=?,approved_at=?,updated_at=? WHERE id=? AND status='requested'`,
      [approvedAmount, adminNote, at, at, at, returnId],
    );
    await recordOrderEvent({
      orderId: order.id,
      type: "return_status",
      actor: "admin",
      message: "Devolução aprovada",
      metadata: { returnId, kind: item.kind, approvedAmountCents: approvedAmount },
    });
    await sendOrderEmail("return_approved", order, {
      dedupeSuffix: returnId.slice(0, 8),
      extraVariables: {
        TIPO: item.kind === "cancellation" ? "Cancelamento" : "Devolução",
        VALOR_APROVADO: brl(approvedAmount),
      },
    }).catch((error) => console.error("Falha ao enviar e-mail de aprovação:", error));
  } else if (action === "reject") {
    await db.run(
      `UPDATE order_returns SET status='rejected',admin_note=?,reviewed_at=COALESCE(reviewed_at,?),
         rejected_at=?,updated_at=? WHERE id=?`,
      [adminNote, at, at, at, returnId],
    );
    await recordOrderEvent({
      orderId: order.id,
      type: "return_status",
      actor: "admin",
      message: "Devolução recusada",
      metadata: { returnId, adminNote },
    });
    await sendOrderEmail("return_rejected", order, {
      dedupeSuffix: returnId.slice(0, 8),
      extraVariables: { MOTIVO: adminNote || "—" },
    }).catch((error) => console.error("Falha ao enviar e-mail de recusa:", error));
  } else if (action === "receive") {
    await db.run(
      `UPDATE order_returns SET status='received',admin_note=?,received_at=?,updated_at=? WHERE id=?`,
      [adminNote, at, at, returnId],
    );
    await recordOrderEvent({
      orderId: order.id,
      type: "return_status",
      actor: "admin",
      message: "Produto devolvido recebido",
      metadata: { returnId },
    });
    await sendOrderEmail("return_received", order, {
      dedupeSuffix: returnId.slice(0, 8),
    }).catch((error) => console.error("Falha ao enviar e-mail de recebimento:", error));
  } else if (action === "refund") {
    const remaining = Math.max(0, order.totalCents - order.refundedCents);
    let amount = remaining;
    if (item.kind !== "cancellation") {
      const requested =
        input.approvedAmountCents !== undefined && input.approvedAmountCents !== null && input.approvedAmountCents !== ""
          ? Math.floor(Number(input.approvedAmountCents))
          : item.approvedAmountCents ?? item.requestedAmountCents;
      if (!Number.isInteger(requested) || requested <= 0) {
        throw new HttpError(400, "return_amount", "Valor do reembolso inválido");
      }
      amount = Math.min(requested, remaining);
    }
    if (amount <= 0) {
      throw new HttpError(409, "refund_limit", "Não há valor restante para reembolsar");
    }
    const refund = await refundOrderPayment({
      order,
      returnId,
      amountCents: amount,
      reason: `${item.kind === "cancellation" ? "Cancelamento" : "Devolução"} ${item.id.slice(0, 8)}`,
      requestedBy: "admin",
      idempotencyKey: `return:${returnId}`,
      cancelOrder: item.kind === "cancellation",
      emailKind: item.kind === "cancellation" ? "cancelled" : "return_refunded",
      extraEmailVariables: {
        TIPO: item.kind === "cancellation" ? "Cancelamento" : "Devolução",
      },
    });
    await db.run(
      `UPDATE order_returns SET status='refunded',approved_amount_cents=?,admin_note=?,
         refunded_at=?,updated_at=? WHERE id=?`,
      [amount, adminNote, at, at, returnId],
    );
    const updatedOrder = (await findOrderById(order.id)) || order;
    if (item.kind === "cancellation" || updatedOrder.refundedCents >= updatedOrder.totalCents) {
      await releaseCouponForOrder(order.id, "refunded", order.reference).catch(() => undefined);
    }
    await recordOrderEvent({
      orderId: order.id,
      type: "return_status",
      actor: "admin",
      message: "Devolução reembolsada",
      metadata: { returnId, refundId: refund.id, amountCents: amount },
    });
  } else if (action === "close") {
    await db.run(
      `UPDATE order_returns SET status='closed',admin_note=?,closed_at=?,updated_at=? WHERE id=?`,
      [adminNote, at, at, returnId],
    );
    await recordOrderEvent({
      orderId: order.id,
      type: "return_status",
      actor: "admin",
      message: "Solicitação encerrada",
      metadata: { returnId },
    });
  } else if (action === "cancel") {
    await db.run(
      `UPDATE order_returns SET status='cancelled',admin_note=?,cancelled_at=?,updated_at=? WHERE id=?`,
      [adminNote, at, at, returnId],
    );
    await recordOrderEvent({
      orderId: order.id,
      type: "return_status",
      actor: "admin",
      message: "Solicitação cancelada",
      metadata: { returnId },
    });
  }
  return (await findReturnById(returnId))!;
}
