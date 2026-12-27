import { createHash, randomUUID } from "node:crypto";
import { PRODUCTS } from "@/app/_data/products";
import { db, type SqlParam } from "./db";
import { recoveryToken, recoveryTokenHash } from "./emailLinks";

export const RECOVERY_STAGE1_MS = 60 * 60_000;
export const RECOVERY_STAGE2_MS = 24 * 60 * 60_000;
export const RECOVERY_EXPIRE_MS = 14 * 24 * 60 * 60_000;

export interface RecoveryItem {
  slug: string;
  id: string;
  title: string;
  qty: number;
  priceCents: number;
}

export interface CartRecovery {
  id: string;
  customerId: string;
  email: string;
  name: string;
  cartHash: string;
  items: RecoveryItem[];
  subtotalCents: number;
  status: string;
  lastActivityAt: string;
  stage1SentAt: string;
  stage2SentAt: string;
  openedAt: string;
  recoveredOrderId: string;
  recoveredAt: string;
  createdAt: string;
  updatedAt: string;
}

interface CartRecoveryRow {
  id: string;
  customer_id: string | null;
  email: string;
  cart_hash: string;
  items_json: string;
  subtotal_cents: number;
  status: string;
  last_activity_at: string;
  stage1_sent_at: string | null;
  stage2_sent_at: string | null;
  opened_at: string | null;
  recovered_order_id: string | null;
  recovered_at: string | null;
  token_hash: string | null;
  created_at: string;
  updated_at: string;
}

const COLUMNS = `id,customer_id,email,cart_hash,items_json,subtotal_cents,status,last_activity_at,
 stage1_sent_at,stage2_sent_at,opened_at,recovered_order_id,recovered_at,token_hash,created_at,updated_at`;

function mapRecovery(row: CartRecoveryRow): CartRecovery {
  let items: RecoveryItem[] = [];
  try {
    const parsed = JSON.parse(row.items_json || "[]");
    if (Array.isArray(parsed)) items = parsed as RecoveryItem[];
  } catch {
    items = [];
  }
  return {
    id: row.id,
    customerId: row.customer_id ?? "",
    email: row.email,
    name: "",
    cartHash: row.cart_hash,
    items,
    subtotalCents: row.subtotal_cents,
    status: row.status,
    lastActivityAt: row.last_activity_at,
    stage1SentAt: row.stage1_sent_at ?? "",
    stage2SentAt: row.stage2_sent_at ?? "",
    openedAt: row.opened_at ?? "",
    recoveredOrderId: row.recovered_order_id ?? "",
    recoveredAt: row.recovered_at ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function sanitizeRecoveryItems(raw: unknown): RecoveryItem[] {
  if (!Array.isArray(raw)) return [];
  const bySlug = new Map<string, RecoveryItem>();
  for (const entry of raw.slice(0, 50)) {
    if (!entry || typeof entry !== "object") continue;
    const src = entry as { slug?: unknown; qty?: unknown; quantity?: unknown };
    const product = PRODUCTS.find(
      (item) => item.slug === String(src.slug || "") && item.available,
    );
    if (!product) continue;
    const qty = Math.floor(Number(src.qty ?? src.quantity));
    if (!Number.isFinite(qty) || qty < 1) continue;
    const current = bySlug.get(product.slug);
    bySlug.set(product.slug, {
      slug: product.slug,
      id: product.id,
      title: product.title,
      priceCents: Math.round(product.price * 100),
      qty: Math.min(9, (current?.qty || 0) + qty),
    });
  }
  return [...bySlug.values()];
}

export function recoveryCartHash(items: RecoveryItem[]) {
  const canonical = items
    .map((item) => `${item.slug}:${item.qty}`)
    .sort()
    .join("|");
  return createHash("sha256").update(canonical).digest("hex").slice(0, 40);
}

function itemsSubtotal(items: RecoveryItem[]) {
  return items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
}

function recoveryWhere(customerId: string, email: string) {
  const clauses: string[] = [];
  const params: SqlParam[] = [];
  if (customerId) {
    clauses.push("customer_id=?");
    params.push(customerId);
  }
  if (email) {
    clauses.push("lower(email)=?");
    params.push(email);
  }
  return { sql: clauses.length ? `(${clauses.join(" OR ")})` : "0", params };
}

/**
 * Atualiza (ou cria) o carrinho salvo para recuperação. Carrinho vazio encerra
 * recuperações ativas: quem esvaziou a sacola não deve receber lembrete.
 */
export async function syncCartRecovery(input: {
  customerId?: string;
  email: string;
  name?: string;
  items: unknown;
}): Promise<CartRecovery | null> {
  const customerId = String(input.customerId || "");
  const email = String(input.email || "").trim().toLowerCase();
  if (!customerId && !email) return null;
  const items = sanitizeRecoveryItems(input.items);
  const at = new Date().toISOString();
  if (items.length === 0) {
    const where = recoveryWhere(customerId, email);
    await db.run(
      `UPDATE cart_recoveries SET status='expired',updated_at=?
       WHERE ${where.sql} AND status='active'`,
      [at, ...where.params],
    );
    return null;
  }
  const hash = recoveryCartHash(items);
  const subtotal = itemsSubtotal(items);
  const where = recoveryWhere(customerId, email);
  const existing = await db.first<CartRecoveryRow>(
    `SELECT ${COLUMNS} FROM cart_recoveries
     WHERE ${where.sql} AND status='active'
     ORDER BY updated_at DESC LIMIT 1`,
    where.params,
  );
  const itemsJson = JSON.stringify(items);
  if (existing) {
    const changed = existing.cart_hash !== hash;
    await db.run(
      `UPDATE cart_recoveries SET
         customer_id=COALESCE(customer_id,?), email=?, cart_hash=?, items_json=?,
         subtotal_cents=?, last_activity_at=?, updated_at=?,
         stage1_sent_at=CASE WHEN ? THEN stage1_sent_at ELSE NULL END,
         stage2_sent_at=CASE WHEN ? THEN stage2_sent_at ELSE NULL END,
         opened_at=CASE WHEN ? THEN opened_at ELSE NULL END
       WHERE id=? AND status='active'`,
      [
        customerId || null,
        email || existing.email,
        hash,
        itemsJson,
        subtotal,
        at,
        at,
        changed ? 0 : 1,
        changed ? 0 : 1,
        changed ? 0 : 1,
        existing.id,
      ],
    );
    const row = await db.first<CartRecoveryRow>(
      `SELECT ${COLUMNS} FROM cart_recoveries WHERE id=?`,
      [existing.id],
    );
    return row ? mapRecovery(row) : null;
  }
  // Se havia mais de uma linha ativa pelo mesmo contato, mantém só a nova.
  await db.run(
    `UPDATE cart_recoveries SET status='expired',updated_at=? WHERE ${where.sql} AND status='active'`,
    [at, ...where.params],
  );
  const id = randomUUID();
  await db.run(
    `INSERT INTO cart_recoveries
     (id,customer_id,email,cart_hash,items_json,subtotal_cents,status,last_activity_at,token_hash,created_at,updated_at)
     VALUES (?,?,?,?,?,?,'active',?,?,?,?)`,
    [
      id,
      customerId || null,
      email,
      hash,
      itemsJson,
      subtotal,
      at,
      recoveryTokenHash(recoveryToken(id)),
      at,
      at,
    ],
  );
  const row = await db.first<CartRecoveryRow>(
    `SELECT ${COLUMNS} FROM cart_recoveries WHERE id=?`,
    [id],
  );
  return row ? mapRecovery(row) : null;
}

export async function findRecoveryByToken(token: string): Promise<CartRecovery | null> {
  const clean = String(token || "").trim();
  if (!clean || clean.length > 100) return null;
  const row = await db.first<CartRecoveryRow>(
    `SELECT ${COLUMNS} FROM cart_recoveries WHERE token_hash=? LIMIT 1`,
    [recoveryTokenHash(clean)],
  );
  return row ? mapRecovery(row) : null;
}

export async function markRecoveryOpened(id: string): Promise<void> {
  const at = new Date().toISOString();
  await db.run(
    `UPDATE cart_recoveries SET opened_at=COALESCE(opened_at,?),updated_at=? WHERE id=?`,
    [at, at, id],
  );
}

/** Um pedido novo do mesmo contato encerra os lembretes pendentes. */
export async function markRecoveryForOrder(input: {
  customerId?: string;
  email?: string;
  orderId: string;
}): Promise<number> {
  const customerId = String(input.customerId || "");
  const email = String(input.email || "").trim().toLowerCase();
  if (!customerId && !email) return 0;
  const where = recoveryWhere(customerId, email);
  const rows = await db.all<{ id: string }>(
    `SELECT id FROM cart_recoveries WHERE ${where.sql} AND status='active'`,
    where.params,
  );
  if (!rows.length) return 0;
  const at = new Date().toISOString();
  let changed = 0;
  for (const row of rows) {
    const result = await db.run(
      `UPDATE cart_recoveries
       SET status='recovered',recovered_order_id=?,recovered_at=?,updated_at=?
       WHERE id=? AND status='active'`,
      [input.orderId, at, at, row.id],
    );
    changed += result.changes;
    await db
      .run(
        `UPDATE email_deliveries SET status='cancelled',last_error='cart_recovered',updated_at=?
         WHERE category='recovery' AND status='pending' AND dedupe_key LIKE ?`,
        [at, `cart:${row.id}:%`],
      )
      .catch(() => undefined);
  }
  return changed;
}

export interface RecoveryStats {
  active: number;
  recovered: number;
  expired: number;
  optedOut: number;
  opened: number;
  stage1Sent: number;
  stage2Sent: number;
}

export async function getRecoveryStats(): Promise<RecoveryStats> {
  const [rows, deliveries] = await Promise.all([
    db.all<{ status: string; total: number; opened: number }>(
      `SELECT status, COUNT(*) AS total,
              SUM(CASE WHEN opened_at IS NOT NULL THEN 1 ELSE 0 END) AS opened
       FROM cart_recoveries GROUP BY status`,
    ),
    db.all<{ kind: string; total: number }>(
      `SELECT kind, COUNT(*) AS total FROM email_deliveries
       WHERE kind IN ('cart_stage1','cart_stage2') AND status='sent' GROUP BY kind`,
    ),
  ]);
  const stats: RecoveryStats = {
    active: 0,
    recovered: 0,
    expired: 0,
    optedOut: 0,
    opened: 0,
    stage1Sent: 0,
    stage2Sent: 0,
  };
  for (const row of rows) {
    const total = Number(row.total ?? 0);
    if (row.status === "active") stats.active = total;
    if (row.status === "recovered") stats.recovered = total;
    if (row.status === "expired") stats.expired = total;
    if (row.status === "opted_out") stats.optedOut = total;
    stats.opened += Number(row.opened ?? 0);
  }
  for (const row of deliveries) {
    if (row.kind === "cart_stage1") stats.stage1Sent = Number(row.total ?? 0);
    if (row.kind === "cart_stage2") stats.stage2Sent = Number(row.total ?? 0);
  }
  return stats;
}

export async function listRecoveries(limit = 100): Promise<CartRecovery[]> {
  const rows = await db.all<CartRecoveryRow>(
    `SELECT ${COLUMNS} FROM cart_recoveries ORDER BY updated_at DESC LIMIT ?`,
    [Math.max(1, Math.min(500, Math.floor(limit)))],
  );
  return rows.map(mapRecovery);
}

export function recoveryUrl(token: string) {
  return `/carrinho/recuperar/${encodeURIComponent(token)}`;
}
