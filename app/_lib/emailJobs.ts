import { randomUUID } from "node:crypto";
import { db } from "./db";
import {
  ORDER_EMAILS,
  brl,
  escapeEmailHtml,
  orderEmailVariables,
  sendRawEmail,
  type EmailCategory,
  type OrderEmailKind,
  type RawEmailInput,
} from "./email";
import {
  RECOVERY_EXPIRE_MS,
  RECOVERY_STAGE1_MS,
  RECOVERY_STAGE2_MS,
  recoveryUrl,
  type RecoveryItem,
} from "./cartRecovery";
import {
  feedbackUrl,
  preferencesUrl,
  recoveryToken,
  unsubscribeUrl,
} from "./emailLinks";
import { isOptedOut } from "./emailPrefs";
import { findCustomerByEmail, findCustomerById } from "./customers";
import { findOrderById, type OrderRecord } from "./store";
import { siteUrl } from "./site";

export const CARE_DELAY_MS = 3 * 24 * 60 * 60_000;
export const FEEDBACK_DELAY_MS = 7 * 24 * 60 * 60_000;
const MAX_ATTEMPTS = 5;
const STALE_SENDING_MS = 5 * 60_000;

export interface QueueEmailInput {
  kind: string;
  category: EmailCategory;
  to: string;
  dedupeKey: string;
  orderId?: string | null;
  customerId?: string | null;
  scheduledFor?: string;
  payload?: unknown;
}

export async function queueEmail(input: QueueEmailInput): Promise<{ queued: boolean; id?: string }> {
  const at = new Date().toISOString();
  const id = randomUUID();
  const scheduledFor = input.scheduledFor || at;
  const result = await db.run(
    `INSERT OR IGNORE INTO email_deliveries
     (id,kind,category,dedupe_key,order_id,customer_id,email,status,attempts,scheduled_for,payload_json,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,'pending',0,?,?,?,?)`,
    [
      id,
      input.kind,
      input.category,
      input.dedupeKey,
      input.orderId || null,
      input.customerId || null,
      String(input.to || "").trim().toLowerCase(),
      scheduledFor,
      JSON.stringify(input.payload ?? {}),
      at,
      at,
    ],
  );
  return result.changes > 0 ? { queued: true, id } : { queued: false };
}

function addMs(dateIso: string, ms: number, fallback: Date) {
  const base = Date.parse(dateIso);
  return new Date((Number.isFinite(base) ? base : fallback.getTime()) + ms).toISOString();
}

async function scheduleLifecycleEmails(now: Date): Promise<{
  careQueued: number;
  feedbackQueued: number;
}> {
  const nowIso = now.toISOString();
  let careQueued = 0;
  let feedbackQueued = 0;
  const orders = await db.all<{
    id: string;
    reference: string;
    email: string;
    customer_id: string | null;
    delivered_at: string;
  }>(
    `SELECT o.id,o.reference,o.email,o.customer_id,o.delivered_at
     FROM orders o
     WHERE o.shipping_status='delivered' AND o.delivered_at IS NOT NULL AND o.email<>''
       AND (
         NOT EXISTS (SELECT 1 FROM email_deliveries d WHERE d.dedupe_key = 'care:' || o.id)
         OR NOT EXISTS (SELECT 1 FROM email_deliveries d WHERE d.dedupe_key = 'feedback:' || o.id)
       )
     ORDER BY o.delivered_at DESC LIMIT 200`,
  );
  for (const order of orders) {
    const careAt = addMs(order.delivered_at, CARE_DELAY_MS, now);
    const feedbackAt = addMs(order.delivered_at, FEEDBACK_DELAY_MS, now);
    if (careAt <= nowIso) {
      const care = await queueEmail({
        kind: "care",
        category: "lifecycle",
        to: order.email,
        dedupeKey: `care:${order.id}`,
        orderId: order.id,
        customerId: order.customer_id,
        scheduledFor: careAt,
      });
      if (care.queued) careQueued += 1;
    }
    if (feedbackAt <= nowIso) {
      const feedback = await queueEmail({
        kind: "feedback",
        category: "lifecycle",
        to: order.email,
        dedupeKey: `feedback:${order.id}`,
        orderId: order.id,
        customerId: order.customer_id,
        scheduledFor: feedbackAt,
      });
      if (feedback.queued) feedbackQueued += 1;
    }
  }
  return { careQueued, feedbackQueued };
}

async function scheduleCartRecoveries(now: Date): Promise<{
  stage1: number;
  stage2: number;
  recovered: number;
  expired: number;
  optedOut: number;
}> {
  const nowIso = now.toISOString();
  const stage1Cutoff = new Date(now.getTime() - RECOVERY_STAGE1_MS).toISOString();
  const stage2Cutoff = new Date(now.getTime() - RECOVERY_STAGE2_MS).toISOString();
  const expireCutoff = new Date(now.getTime() - RECOVERY_EXPIRE_MS).toISOString();
  let stage1 = 0;
  let stage2 = 0;
  let recovered = 0;
  let expired = 0;
  let optedOut = 0;

  // Pedido posterior ao último contato com a sacola marca a recuperação.
  const recoveredRows = await db.all<{ id: string; order_id: string }>(
    `SELECT c.id, o.id AS order_id
     FROM cart_recoveries c JOIN orders o
       ON (o.customer_id IS NOT NULL AND o.customer_id=c.customer_id)
       OR (o.customer_id IS NULL AND lower(o.email)=lower(c.email))
     WHERE c.status='active' AND o.created_at > c.last_activity_at
       AND o.payment_status NOT IN ('rejected','cancelled')
     LIMIT 200`,
  );
  const seenRecovered = new Set<string>();
  for (const row of recoveredRows) {
    if (seenRecovered.has(row.id)) continue;
    seenRecovered.add(row.id);
    const result = await db.run(
      `UPDATE cart_recoveries SET status='recovered',recovered_order_id=?,recovered_at=?,updated_at=?
       WHERE id=? AND status='active'`,
      [row.order_id, nowIso, nowIso, row.id],
    );
    if (result.changes > 0) {
      recovered += 1;
      await db
        .run(
          `UPDATE email_deliveries SET status='cancelled',last_error='cart_recovered',updated_at=?
           WHERE category='recovery' AND status='pending' AND dedupe_key LIKE ?`,
          [nowIso, `cart:${row.id}:%`],
        )
        .catch(() => undefined);
    }
  }

  const expiredRows = await db.run(
    `UPDATE cart_recoveries SET status='expired',updated_at=?
     WHERE status='active' AND last_activity_at<?`,
    [nowIso, expireCutoff],
  );
  expired += expiredRows.changes;

  const stage1Rows = await db.all<{
    id: string;
    customer_id: string | null;
    email: string;
    items_json: string;
    subtotal_cents: number;
    last_activity_at: string;
  }>(
    `SELECT id,customer_id,email,items_json,subtotal_cents,last_activity_at
     FROM cart_recoveries
     WHERE status='active' AND stage1_sent_at IS NULL AND last_activity_at<=?
     ORDER BY last_activity_at ASC LIMIT 100`,
    [stage1Cutoff],
  );
  for (const row of stage1Rows) {
    if (await isOptedOut(row.email)) {
      await db.run(
        "UPDATE cart_recoveries SET status='opted_out',updated_at=? WHERE id=? AND status='active'",
        [nowIso, row.id],
      );
      optedOut += 1;
      continue;
    }
    const customer = row.customer_id
      ? await findCustomerById(row.customer_id).catch(() => undefined)
      : await findCustomerByEmail(row.email).catch(() => undefined);
    let items: RecoveryItem[] = [];
    try {
      const parsed = JSON.parse(row.items_json || "[]");
      if (Array.isArray(parsed)) items = parsed as RecoveryItem[];
    } catch {
      items = [];
    }
    if (!items.length) continue;
    const queued = await queueEmail({
      kind: "cart_stage1",
      category: "recovery",
      to: row.email,
      dedupeKey: `cart:${row.id}:stage1`,
      customerId: row.customer_id,
      payload: {
        recoveryId: row.id,
        name: customer?.name || "",
        items,
        subtotalCents: row.subtotal_cents,
      },
      scheduledFor: nowIso,
    });
    if (queued.queued) stage1 += 1;
    await db.run(
      "UPDATE cart_recoveries SET stage1_sent_at=?,updated_at=? WHERE id=? AND stage1_sent_at IS NULL",
      [nowIso, nowIso, row.id],
    );
  }

  const stage2Rows = await db.all<{
    id: string;
    customer_id: string | null;
    email: string;
    items_json: string;
    subtotal_cents: number;
  }>(
    `SELECT id,customer_id,email,items_json,subtotal_cents
     FROM cart_recoveries
     WHERE status='active' AND stage1_sent_at IS NOT NULL AND stage2_sent_at IS NULL
       AND last_activity_at<=?
     ORDER BY last_activity_at ASC LIMIT 100`,
    [stage2Cutoff],
  );
  for (const row of stage2Rows) {
    if (await isOptedOut(row.email)) {
      await db.run(
        "UPDATE cart_recoveries SET status='opted_out',updated_at=? WHERE id=? AND status='active'",
        [nowIso, row.id],
      );
      optedOut += 1;
      continue;
    }
    const customer = row.customer_id
      ? await findCustomerById(row.customer_id).catch(() => undefined)
      : await findCustomerByEmail(row.email).catch(() => undefined);
    let items: RecoveryItem[] = [];
    try {
      const parsed = JSON.parse(row.items_json || "[]");
      if (Array.isArray(parsed)) items = parsed as RecoveryItem[];
    } catch {
      items = [];
    }
    if (!items.length) continue;
    const queued = await queueEmail({
      kind: "cart_stage2",
      category: "recovery",
      to: row.email,
      dedupeKey: `cart:${row.id}:stage2`,
      customerId: row.customer_id,
      payload: {
        recoveryId: row.id,
        name: customer?.name || "",
        items,
        subtotalCents: row.subtotal_cents,
      },
      scheduledFor: nowIso,
    });
    if (queued.queued) stage2 += 1;
    await db.run(
      "UPDATE cart_recoveries SET stage2_sent_at=?,updated_at=? WHERE id=? AND stage2_sent_at IS NULL",
      [nowIso, nowIso, row.id],
    );
  }

  return { stage1, stage2, recovered, expired, optedOut };
}

interface DeliveryRow {
  id: string;
  kind: string;
  category: EmailCategory;
  dedupe_key: string;
  order_id: string | null;
  customer_id: string | null;
  email: string;
  status: string;
  attempts: number;
  scheduled_for: string;
  claimed_at: string | null;
  payload_json: string;
}

const DELIVERY_COLUMNS = `id,kind,category,dedupe_key,order_id,customer_id,email,status,attempts,
 scheduled_for,claimed_at,payload_json`;

const LIFECYCLE_TEMPLATES: Record<
  string,
  { templateEnv: string; subject: (order: OrderRecord) => string }
> = {
  care: {
    templateEnv: "RESEND_TEMPLATE_CUIDADOS",
    subject: (order) => `Um cuidado com sua escova — pedido ${order.reference}`,
  },
  feedback: {
    templateEnv: "RESEND_TEMPLATE_AVALIACAO",
    subject: (order) => `Como foi seu pedido ${order.reference}?`,
  },
};

const CART_TEMPLATES: Record<
  string,
  { templateEnv: string; subject: (name: string) => string }
> = {
  cart_stage1: {
    templateEnv: "RESEND_TEMPLATE_CARRINHO_1",
    subject: (name) => (name ? `${name}, você deixou itens na sacola` : "Você deixou itens na sacola"),
  },
  cart_stage2: {
    templateEnv: "RESEND_TEMPLATE_CARRINHO_2",
    subject: (name) => (name ? `${name}, sua sacola ainda está esperando` : "Sua sacola ainda está esperando"),
  },
};

function parsePayload(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

async function deliveryMessage(
  row: DeliveryRow,
): Promise<{ input: RawEmailInput; order?: OrderRecord } | { cancelReason: string }> {
  const payload = parsePayload(row.payload_json);
  if (row.kind in ORDER_EMAILS) {
    if (!row.order_id) return { cancelReason: "order_missing" };
    const order = await findOrderById(row.order_id);
    if (!order) return { cancelReason: "order_missing" };
    const kind = row.kind as OrderEmailKind;
    const config = ORDER_EMAILS[kind];
    const tracking = typeof payload.tracking === "string" ? payload.tracking : null;
    const extra =
      payload.extra && typeof payload.extra === "object"
        ? (payload.extra as Record<string, string>)
        : {};
    const storedKey =
      typeof payload.idempotencyKey === "string" && payload.idempotencyKey
        ? payload.idempotencyKey
        : `haru-pedido-${order.reference}-${config.idempotency}`;
    return {
      order,
      input: {
        kind,
        to: row.email,
        templateEnv: config.templateEnv,
        subject: config.subject(order.reference),
        variables: orderEmailVariables(kind, order, tracking, extra),
        idempotencyKey: storedKey,
        label: `pedido ${kind}`,
      },
    };
  }
  if (row.kind === "care" || row.kind === "feedback") {
    if (!row.order_id) return { cancelReason: "order_missing" };
    const order = await findOrderById(row.order_id);
    if (!order) return { cancelReason: "order_missing" };
    const template = LIFECYCLE_TEMPLATES[row.kind];
    const extra: Record<string, string> = {
      PREFERENCIAS_URL: preferencesUrl(row.email),
      DESCADASTRO_URL: unsubscribeUrl(row.email),
    };
    if (row.kind === "feedback") {
      extra.AVALIACAO_URL = feedbackUrl(order.reference, order.id);
    }
    return {
      order,
      input: {
        kind: row.kind,
        to: row.email,
        templateEnv: template.templateEnv,
        subject: template.subject(order),
        variables: orderEmailVariables("delivered", order, null, extra),
        idempotencyKey: `haru-${row.kind}-${order.reference}`,
        label: row.kind === "care" ? "cuidados" : "avaliação",
      },
    };
  }
  if (row.kind in CART_TEMPLATES) {
    const template = CART_TEMPLATES[row.kind];
    const items = Array.isArray(payload.items) ? (payload.items as RecoveryItem[]) : [];
    const recoveryId = String(payload.recoveryId || "");
    const name = String(payload.name || "").trim().split(/\s+/)[0] || "cliente";
    if (!recoveryId || !items.length) return { cancelReason: "cart_empty" };
    const lines = items.map((item) => {
      const title = String(item.title || item.slug || "Item");
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      const cents =
        Number(item.priceCents) > 0
          ? Number(item.priceCents)
          : 0;
      return `${title} × ${qty}${cents ? ` — ${brl(cents * qty)}` : ""}`;
    });
    const subtotal = Number(payload.subtotalCents || 0);
    const token = recoveryToken(recoveryId);
    return {
      input: {
        kind: row.kind,
        to: row.email,
        templateEnv: template.templateEnv,
        subject: template.subject(name),
        variables: {
          NOME: escapeEmailHtml(name),
          ITENS: escapeEmailHtml((lines.join("\n") || "—").slice(0, 1900)),
          SUBTOTAL: brl(subtotal),
          CARRINHO_URL: `${siteUrl()}${recoveryUrl(token)}`,
          LOJA_URL: siteUrl(),
          PREFERENCIAS_URL: preferencesUrl(row.email),
          DESCADASTRO_URL: unsubscribeUrl(row.email),
        },
        idempotencyKey: `haru-${row.kind}-${recoveryId}`,
        label: row.kind === "cart_stage1" ? "carrinho 1" : "carrinho 2",
      },
    };
  }
  return { cancelReason: "unknown_kind" };
}

function retryAt(attempts: number, now: Date) {
  const minutes = Math.min(60, Math.max(1, attempts * 5));
  return new Date(now.getTime() + minutes * 60_000).toISOString();
}

async function finishDelivery(
  row: DeliveryRow,
  attempts: number,
  now: Date,
  result: { id: string | null; error: { name: string; message: string; transient: boolean } | null },
) {
  const iso = now.toISOString();
  if (result.id) {
    await db.run(
      `UPDATE email_deliveries SET status='sent',sent_at=?,resend_id=?,last_error='',updated_at=? WHERE id=?`,
      [iso, result.id, iso, row.id],
    );
    return "sent";
  }
  const message = result.error
    ? `${result.error.name}: ${result.error.message}`.slice(0, 300)
    : "erro";
  if (result.error?.transient && attempts < MAX_ATTEMPTS) {
    await db.run(
      `UPDATE email_deliveries SET status='pending',scheduled_for=?,last_error=?,updated_at=? WHERE id=?`,
      [retryAt(attempts, now), message, iso, row.id],
    );
    return "retry";
  }
  await db.run(
    `UPDATE email_deliveries SET status='failed',last_error=?,updated_at=? WHERE id=?`,
    [message, iso, row.id],
  );
  return "failed";
}

export interface ProcessEmailResult {
  ok: true;
  processed: number;
  sent: number;
  retried: number;
  failed: number;
  cancelled: number;
  scheduledCare: number;
  scheduledFeedback: number;
  recoveryStage1: number;
  recoveryStage2: number;
  recovered: number;
  expired: number;
  optedOut: number;
}

/**
 * Executa o agendador: agenda cuidados/avaliação e lembretes de carrinho,
 * depois envia as entregas vencidas. Idempotente: pode rodar várias vezes.
 */
export async function processDueEmails(options: { now?: Date; limit?: number } = {}): Promise<ProcessEmailResult> {
  const now = options.now || new Date();
  const iso = now.toISOString();
  const limit = Math.max(1, Math.min(200, Math.floor(options.limit || 50)));
  const lifecycle = await scheduleLifecycleEmails(now);
  const recovery = await scheduleCartRecoveries(now);
  const staleCutoff = new Date(now.getTime() - STALE_SENDING_MS).toISOString();
  const rows = await db.all<DeliveryRow>(
    `SELECT ${DELIVERY_COLUMNS} FROM email_deliveries
     WHERE (status='pending' AND scheduled_for<=?)
        OR (status='sending' AND claimed_at IS NOT NULL AND claimed_at<=?)
     ORDER BY scheduled_for ASC LIMIT ?`,
    [iso, staleCutoff, limit],
  );
  let sent = 0;
  let retried = 0;
  let failed = 0;
  let cancelled = 0;
  for (const row of rows) {
    const claim = await db.run(
      `UPDATE email_deliveries
       SET status='sending',attempts=attempts+1,claimed_at=?,updated_at=?
       WHERE id=?
         AND ((status='pending' AND scheduled_for<=?)
           OR (status='sending' AND claimed_at IS NOT NULL AND claimed_at<=?))`,
      [iso, iso, row.id, iso, staleCutoff],
    );
    if (claim.changes <= 0) continue;
    const attempts = row.attempts + 1;
    if (row.category !== "transactional" && (await isOptedOut(row.email))) {
      await db.run(
        `UPDATE email_deliveries SET status='cancelled',last_error='opt_out',updated_at=? WHERE id=?`,
        [iso, row.id],
      );
      cancelled += 1;
      continue;
    }
    try {
      const message = await deliveryMessage(row);
      if ("cancelReason" in message) {
        await db.run(
          `UPDATE email_deliveries SET status='cancelled',last_error=?,updated_at=? WHERE id=?`,
          [message.cancelReason, iso, row.id],
        );
        cancelled += 1;
        continue;
      }
      const result = await sendRawEmail(message.input);
      const outcome = await finishDelivery(row, attempts, now, result);
      if (outcome === "sent") sent += 1;
      else if (outcome === "retry") retried += 1;
      else failed += 1;
    } catch (error) {
      await finishDelivery(
        row,
        attempts,
        now,
        {
          id: null,
          error: {
            name: "worker_error",
            message: error instanceof Error ? error.message : String(error),
            transient: true,
          },
        },
      );
      retried += 1;
    }
  }
  return {
    ok: true,
    processed: rows.length,
    sent,
    retried,
    failed,
    cancelled,
    scheduledCare: lifecycle.careQueued,
    scheduledFeedback: lifecycle.feedbackQueued,
    recoveryStage1: recovery.stage1,
    recoveryStage2: recovery.stage2,
    recovered: recovery.recovered,
    expired: recovery.expired,
    optedOut: recovery.optedOut,
  };
}

export interface EmailDeliveryView {
  id: string;
  kind: string;
  category: string;
  email: string;
  status: string;
  attempts: number;
  scheduledFor: string;
  sentAt: string;
  lastError: string;
  resendId: string;
  createdAt: string;
}

interface EmailDeliveryRow {
  id: string;
  kind: string;
  category: string;
  email: string;
  status: string;
  attempts: number;
  scheduled_for: string;
  sent_at: string | null;
  last_error: string;
  resend_id: string | null;
  created_at: string;
}

function mapDelivery(row: EmailDeliveryRow): EmailDeliveryView {
  return {
    id: row.id,
    kind: row.kind,
    category: row.category,
    email: row.email,
    status: row.status,
    attempts: Number(row.attempts ?? 0),
    scheduledFor: row.scheduled_for,
    sentAt: row.sent_at ?? "",
    lastError: row.last_error,
    resendId: row.resend_id ?? "",
    createdAt: row.created_at,
  };
}

const DELIVERY_VIEW_COLUMNS = `id,kind,category,email,status,attempts,scheduled_for,sent_at,last_error,resend_id,created_at`;

export async function listOrderDeliveries(orderId: string): Promise<EmailDeliveryView[]> {
  const rows = await db.all<EmailDeliveryRow>(
    `SELECT ${DELIVERY_VIEW_COLUMNS} FROM email_deliveries
     WHERE order_id=? ORDER BY created_at DESC LIMIT 100`,
    [orderId],
  );
  return rows.map(mapDelivery);
}

export async function listRecentDeliveries(limit = 100): Promise<EmailDeliveryView[]> {
  const rows = await db.all<EmailDeliveryRow>(
    `SELECT ${DELIVERY_VIEW_COLUMNS} FROM email_deliveries
     ORDER BY created_at DESC LIMIT ?`,
    [Math.max(1, Math.min(500, Math.floor(limit)))],
  );
  return rows.map(mapDelivery);
}

export async function getEmailStats() {
  const rows = await db.all<{ status: string; total: number }>(
    "SELECT status, COUNT(*) AS total FROM email_deliveries GROUP BY status",
  );
  const stats: Record<string, number> = {
    pending: 0,
    sending: 0,
    sent: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const row of rows) stats[row.status] = Number(row.total ?? 0);
  return stats;
}
