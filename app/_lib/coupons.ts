import { randomUUID } from "node:crypto";
import { db } from "./db";
import { HttpError } from "./http";
import { PayError } from "./pay";

export type CouponKind = "percent" | "fixed" | "free_shipping";

export interface Coupon {
  id: string;
  code: string;
  description: string;
  kind: CouponKind;
  value: number;
  minSubtotalCents: number;
  maxDiscountCents: number | null;
  startsAt: string;
  endsAt: string;
  usageLimit: number | null;
  usageLimitPerCustomer: number | null;
  firstOrderOnly: boolean;
  usedCount: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedCoupon {
  id: string;
  code: string;
  kind: CouponKind;
  value: number;
  /** Desconto sobre os produtos (frete grátis é aplicado no preço final). */
  discountCents: number;
}

interface CouponRow {
  id: string;
  code: string;
  description: string;
  kind: CouponKind;
  value: number;
  min_subtotal_cents: number;
  max_discount_cents: number | null;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  usage_limit_per_customer: number | null;
  first_order_only: number;
  used_count: number;
  active: number;
  created_at: string;
  updated_at: string;
}

const COLUMNS = `id,code,description,kind,value,min_subtotal_cents,max_discount_cents,
 starts_at,ends_at,usage_limit,usage_limit_per_customer,first_order_only,used_count,active,
 created_at,updated_at`;

function mapCoupon(row: CouponRow): Coupon {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    kind: row.kind,
    value: row.value,
    minSubtotalCents: row.min_subtotal_cents,
    maxDiscountCents: row.max_discount_cents,
    startsAt: row.starts_at || "",
    endsAt: row.ends_at || "",
    usageLimit: row.usage_limit,
    usageLimitPerCustomer: row.usage_limit_per_customer,
    firstOrderOnly: row.first_order_only === 1,
    usedCount: row.used_count,
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function normalizeCouponCode(value: unknown) {
  return String(value ?? "").replace(/\s+/g, "").toUpperCase().slice(0, 40);
}

export async function listCoupons(): Promise<Coupon[]> {
  const rows = await db.all<CouponRow>(
    `SELECT ${COLUMNS} FROM coupons ORDER BY active DESC, created_at DESC`,
  );
  return rows.map(mapCoupon);
}

export async function findCouponById(id: string): Promise<Coupon | undefined> {
  const row = await db.first<CouponRow>(
    `SELECT ${COLUMNS} FROM coupons WHERE id=?`,
    [id],
  );
  return row ? mapCoupon(row) : undefined;
}

export async function findCouponByCode(code: string): Promise<Coupon | undefined> {
  const clean = normalizeCouponCode(code);
  if (!clean) return undefined;
  const row = await db.first<CouponRow>(
    `SELECT ${COLUMNS} FROM coupons WHERE code=? COLLATE NOCASE`,
    [clean],
  );
  return row ? mapCoupon(row) : undefined;
}

export interface CouponResolutionInput {
  code: string;
  subtotalCents: number;
  customerId?: string;
  email?: string;
}

function productDiscount(coupon: Coupon, subtotalCents: number) {
  let discount = 0;
  if (coupon.kind === "percent") {
    discount = Math.floor((subtotalCents * coupon.value) / 100);
  } else if (coupon.kind === "fixed") {
    discount = coupon.value;
  }
  if (coupon.maxDiscountCents != null && discount > coupon.maxDiscountCents) {
    discount = coupon.maxDiscountCents;
  }
  return Math.max(0, Math.min(subtotalCents, Math.floor(discount)));
}

/**
 * Valida o cupom para um pedido no servidor. Lança PayError com códigos
 * específicos para o checkout explicar o motivo sem revelar dados internos.
 */
export async function resolveCoupon(
  input: CouponResolutionInput,
  now = new Date(),
): Promise<ResolvedCoupon | null> {
  const code = normalizeCouponCode(input.code);
  if (!code) return null;
  const coupon = await findCouponByCode(code);
  if (!coupon || !coupon.active) {
    throw new PayError("coupon", 400, "Cupom inválido");
  }
  const iso = now.toISOString();
  if (coupon.endsAt && iso >= coupon.endsAt) {
    throw new PayError("coupon_expired", 400, "Cupom expirado");
  }
  if (coupon.startsAt && iso < coupon.startsAt) {
    throw new PayError("coupon", 400, "Cupom ainda não válido");
  }
  if (input.subtotalCents < coupon.minSubtotalCents) {
    throw new PayError("coupon_min", 400, "Valor mínimo do cupom não atingido");
  }
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    throw new PayError("coupon_limit", 400, "Limite de uso do cupom atingido");
  }
  const customerId = String(input.customerId || "");
  const email = String(input.email || "").trim().toLowerCase();
  if (coupon.usageLimitPerCustomer != null) {
    const row = await db.first<{ total: number }>(
      `SELECT COUNT(*) AS total FROM coupon_redemptions
       WHERE coupon_id=? AND status IN ('reserved','applied')
         AND ((? <> '' AND customer_id=?) OR (? <> '' AND lower(email)=?))`,
      [coupon.id, customerId, customerId, email, email],
    );
    if (Number(row?.total ?? 0) >= coupon.usageLimitPerCustomer) {
      throw new PayError("coupon_limit", 400, "Limite por cliente atingido");
    }
  }
  if (coupon.firstOrderOnly) {
    const row = await db.first<{ total: number }>(
      `SELECT COUNT(*) AS total FROM orders
       WHERE ((? <> '' AND customer_id=?) OR (? <> '' AND lower(email)=?))
         AND payment_status NOT IN ('rejected','cancelled')`,
      [customerId, customerId, email, email],
    );
    if (Number(row?.total ?? 0) > 0) {
      throw new PayError("coupon_first", 400, "Cupom válido só no primeiro pedido");
    }
  }
  return {
    id: coupon.id,
    code: coupon.code.toUpperCase(),
    kind: coupon.kind,
    value: coupon.value,
    discountCents: productDiscount(coupon, input.subtotalCents),
  };
}

export interface RedeemInput {
  couponId: string;
  orderId: string;
  orderReference?: string;
  customerId?: string;
  email?: string;
  code: string;
  discountCents: number;
}

/** Reserva um uso do cupom para o pedido antes da cobrança. */
export async function reserveCoupon(input: RedeemInput): Promise<void> {
  const at = new Date().toISOString();
  const updated = await db.run(
    `UPDATE coupons SET used_count=used_count+1,updated_at=?
     WHERE id=? AND active=1
       AND (usage_limit IS NULL OR used_count < usage_limit)`,
    [at, input.couponId],
  );
  if (updated.changes <= 0) {
    throw new PayError("coupon_limit", 409, "Limite de uso do cupom atingido");
  }
  try {
    await db.run(
      `INSERT INTO coupon_redemptions
       (id,coupon_id,order_id,order_reference,customer_id,email,code,discount_cents,status,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,'reserved',?,?)`,
      [
        randomUUID(),
        input.couponId,
        input.orderId,
        input.orderReference || "",
        input.customerId || null,
        String(input.email || "").toLowerCase(),
        input.code,
        input.discountCents,
        at,
        at,
      ],
    );
  } catch (error) {
    await db
      .run(
        "UPDATE coupons SET used_count=CASE WHEN used_count>0 THEN used_count-1 ELSE 0 END,updated_at=? WHERE id=?",
        [at, input.couponId],
      )
      .catch(() => undefined);
    throw error;
  }
}

export async function applyCouponForOrder(orderId: string, reference = ""): Promise<void> {
  const at = new Date().toISOString();
  const redemption = await findRedemption(orderId, reference);
  if (!redemption) return;
  await db.run(
    `UPDATE coupon_redemptions
     SET status='applied',order_id=CASE WHEN ?<>'' THEN ? ELSE order_id END,
         applied_at=COALESCE(applied_at,?),updated_at=?
     WHERE id=? AND status='reserved'`,
    [orderId, orderId, at, at, redemption.id],
  );
}

function findRedemption(orderId: string, reference = "") {
  return db.first<{ id: string; coupon_id: string; status: string }>(
    `SELECT id,coupon_id,status FROM coupon_redemptions
     WHERE order_id=? OR (order_reference<>'' AND order_reference=?)
     ORDER BY CASE WHEN order_id=? THEN 0 ELSE 1 END LIMIT 1`,
    [orderId, reference, orderId],
  );
}

/**
 * Pedido criado pela reconciliação do webhook pode não ter reservado o cupom
 * (o checkout caiu depois de cobrar). Registra o resgate para honrar o desconto.
 */
export async function ensureCouponApplied(
  order: { id: string; reference: string; coupon: string; discountCents: number; customerId: string; email: string },
): Promise<void> {
  if (!order.coupon) return;
  const existing = await findRedemption(order.id, order.reference);
  if (existing) {
    if (existing.status === "reserved") {
      await applyCouponForOrder(order.id, order.reference);
    } else if (existing.status === "applied" && existing.coupon_id) {
      await db.run(
        "UPDATE coupon_redemptions SET order_id=?,updated_at=? WHERE id=? AND order_id<>?",
        [order.id, new Date().toISOString(), existing.id, order.id],
      );
    } else if (existing.status === "released") {
      // Foi liberado antes de o pagamento ser confirmado: honra o desconto.
      await db.run(
        `UPDATE coupon_redemptions SET status='applied',released_reason='',released_at=NULL,
           order_id=?,updated_at=? WHERE id=?`,
        [order.id, new Date().toISOString(), existing.id],
      );
      await db.run(
        "UPDATE coupons SET used_count=used_count+1,updated_at=? WHERE id=?",
        [new Date().toISOString(), existing.coupon_id],
      );
    }
    return;
  }
  const coupon = await findCouponByCode(order.coupon);
  if (!coupon) return;
  const at = new Date().toISOString();
  const inserted = await db.run(
    `INSERT OR IGNORE INTO coupon_redemptions
     (id,coupon_id,order_id,order_reference,customer_id,email,code,discount_cents,status,created_at,updated_at,applied_at)
     VALUES (?,?,?,?,?,?,?,?,'applied',?,?,?)`,
    [
      randomUUID(),
      coupon.id,
      order.id,
      order.reference,
      order.customerId || null,
      String(order.email || "").toLowerCase(),
      coupon.code.toUpperCase(),
      Math.max(0, order.discountCents),
      at,
      at,
      at,
    ],
  );
  if (inserted.changes > 0) {
    await db.run(
      "UPDATE coupons SET used_count=used_count+1,updated_at=? WHERE id=?",
      [at, coupon.id],
    );
  }
}

export async function releaseCouponForOrder(
  orderId: string,
  reason = "order_closed",
  reference = "",
): Promise<void> {
  const at = new Date().toISOString();
  const redemption = await findRedemption(orderId, reference);
  if (!redemption || redemption.status === "released") return;
  const updated = await db.run(
    `UPDATE coupon_redemptions
     SET status='released',released_reason=?,released_at=?,updated_at=?
     WHERE id=? AND status IN ('reserved','applied')`,
    [reason.slice(0, 80), at, at, redemption.id],
  );
  if (updated.changes > 0) {
    await db.run(
      `UPDATE coupons SET used_count=CASE WHEN used_count>0 THEN used_count-1 ELSE 0 END,updated_at=?
       WHERE id=?`,
      [at, redemption.coupon_id],
    );
  }
}

/** Aplica ou libera o cupom conforme o status atual do pedido. */
export async function syncCouponForOrder(order: {
  id: string;
  reference: string;
  coupon: string;
  discountCents: number;
  customerId: string;
  email: string;
  paymentStatus: string;
}): Promise<void> {
  if (!order.coupon) return;
  if (order.paymentStatus === "approved" || order.paymentStatus === "authorized") {
    await ensureCouponApplied(order);
  } else if (["rejected", "cancelled", "refunded", "charged_back"].includes(order.paymentStatus)) {
    const existing = await findRedemption(order.id, order.reference);
    if (existing) {
      await releaseCouponForOrder(order.id, order.paymentStatus, order.reference);
    }
  }
}

export async function getFreeShippingThreshold(): Promise<number | null> {
  try {
    const row = await db.first<{ free_shipping_threshold_cents: number | null }>(
      "SELECT free_shipping_threshold_cents FROM promotion_settings WHERE id=1",
    );
    const value = row?.free_shipping_threshold_cents;
    return value != null && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export async function setFreeShippingThreshold(value: number | null): Promise<void> {
  if (value != null && (!Number.isInteger(value) || value < 0)) {
    throw new HttpError(400, "settings", "Valor de frete grátis inválido");
  }
  await db.run(
    `INSERT INTO promotion_settings(id,free_shipping_threshold_cents,updated_at) VALUES (1,?,?)
     ON CONFLICT(id) DO UPDATE SET
       free_shipping_threshold_cents=excluded.free_shipping_threshold_cents,
       updated_at=excluded.updated_at`,
    [value && value > 0 ? value : null, new Date().toISOString()],
  );
}

export function freeShippingApplies(subtotalCents: number, thresholdCents: number | null) {
  return thresholdCents != null && thresholdCents > 0 && subtotalCents >= thresholdCents;
}

export interface CouponAdminInput {
  code: string;
  description: string;
  kind: CouponKind;
  value: number;
  minSubtotalCents: number;
  maxDiscountCents: number | null;
  startsAt: string;
  endsAt: string;
  usageLimit: number | null;
  usageLimitPerCustomer: number | null;
  firstOrderOnly: boolean;
  active: boolean;
}

function intOrNull(value: unknown, min: number) {
  if (value == null || value === "") return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min) {
    throw new HttpError(400, "coupon", "Valor numérico inválido");
  }
  return number;
}

function dateOrEmpty(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) throw new HttpError(400, "coupon", "Data inválida");
  return new Date(time).toISOString();
}

export function validateCouponInput(raw: unknown): CouponAdminInput {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const code = normalizeCouponCode(src.code);
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) {
    throw new HttpError(400, "coupon", "Código do cupom inválido");
  }
  const kind = String(src.kind || "percent") as CouponKind;
  if (!["percent", "fixed", "free_shipping"].includes(kind)) {
    throw new HttpError(400, "coupon", "Tipo de cupom inválido");
  }
  const description = String(src.description ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  let value = Number(src.value ?? 0);
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new HttpError(400, "coupon", "Valor do cupom inválido");
  }
  if (kind === "percent" && (value < 1 || value > 100)) {
    throw new HttpError(400, "coupon", "Percentual deve ficar entre 1 e 100");
  }
  if (kind === "fixed" && value <= 0) {
    throw new HttpError(400, "coupon", "Valor fixo deve ser maior que zero");
  }
  if (kind === "free_shipping") value = 0;
  const minSubtotalCents = intOrNull(src.minSubtotalCents, 0) ?? 0;
  const maxDiscountCents = intOrNull(src.maxDiscountCents, 0);
  const startsAt = dateOrEmpty(src.startsAt);
  const endsAt = dateOrEmpty(src.endsAt);
  if (startsAt && endsAt && startsAt >= endsAt) {
    throw new HttpError(400, "coupon", "A data final deve ser depois do início");
  }
  return {
    code,
    description,
    kind,
    value,
    minSubtotalCents,
    maxDiscountCents,
    startsAt,
    endsAt,
    usageLimit: intOrNull(src.usageLimit, 1),
    usageLimitPerCustomer: intOrNull(src.usageLimitPerCustomer, 1),
    firstOrderOnly: Boolean(src.firstOrderOnly),
    active: src.active === undefined ? true : Boolean(src.active),
  };
}

export async function createCoupon(input: CouponAdminInput): Promise<Coupon> {
  const id = randomUUID();
  const at = new Date().toISOString();
  try {
    await db.run(
      `INSERT INTO coupons
       (id,code,description,kind,value,min_subtotal_cents,max_discount_cents,starts_at,ends_at,
        usage_limit,usage_limit_per_customer,first_order_only,active,used_count,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?)`,
      [
        id,
        input.code,
        input.description,
        input.kind,
        input.value,
        input.minSubtotalCents,
        input.maxDiscountCents,
        input.startsAt || null,
        input.endsAt || null,
        input.usageLimit,
        input.usageLimitPerCustomer,
        input.firstOrderOnly ? 1 : 0,
        input.active ? 1 : 0,
        at,
        at,
      ],
    );
  } catch {
    throw new HttpError(409, "coupon", "Já existe um cupom com este código");
  }
  return (await findCouponById(id))!;
}

export async function updateCoupon(id: string, input: CouponAdminInput): Promise<Coupon> {
  const at = new Date().toISOString();
  try {
    const { changes } = await db.run(
      `UPDATE coupons SET code=?,description=?,kind=?,value=?,min_subtotal_cents=?,
         max_discount_cents=?,starts_at=?,ends_at=?,usage_limit=?,usage_limit_per_customer=?,
         first_order_only=?,active=?,updated_at=?
       WHERE id=?`,
      [
        input.code,
        input.description,
        input.kind,
        input.value,
        input.minSubtotalCents,
        input.maxDiscountCents,
        input.startsAt || null,
        input.endsAt || null,
        input.usageLimit,
        input.usageLimitPerCustomer,
        input.firstOrderOnly ? 1 : 0,
        input.active ? 1 : 0,
        at,
        id,
      ],
    );
    if (changes <= 0) throw new HttpError(404, "coupon", "Cupom não encontrado");
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(409, "coupon", "Já existe um cupom com este código");
  }
  return (await findCouponById(id))!;
}

export async function deleteCoupon(id: string): Promise<void> {
  const used = await db.first<{ total: number }>(
    "SELECT COUNT(*) AS total FROM coupon_redemptions WHERE coupon_id=?",
    [id],
  );
  if (Number(used?.total ?? 0) > 0) {
    throw new HttpError(409, "coupon", "Cupom já usado: desative em vez de excluir");
  }
  const { changes } = await db.run("DELETE FROM coupons WHERE id=?", [id]);
  if (changes <= 0) throw new HttpError(404, "coupon", "Cupom não encontrado");
}

export interface CouponRedemptionRow {
  id: string;
  coupon_id: string;
  order_id: string;
  email: string;
  code: string;
  discount_cents: number;
  status: string;
  created_at: string;
}

export async function listRedemptions(limit = 100): Promise<CouponRedemptionRow[]> {
  return db.all<CouponRedemptionRow>(
    `SELECT id,coupon_id,order_id,email,code,discount_cents,status,created_at
     FROM coupon_redemptions ORDER BY created_at DESC LIMIT ?`,
    [limit],
  );
}
