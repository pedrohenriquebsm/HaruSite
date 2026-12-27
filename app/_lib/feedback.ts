import { randomUUID } from "node:crypto";
import { db } from "./db";
import { HttpError } from "./http";

export interface OrderFeedback {
  id: string;
  orderId: string;
  customerId: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

interface FeedbackRow {
  id: string;
  order_id: string;
  customer_id: string | null;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

function mapFeedback(row: FeedbackRow): OrderFeedback {
  return {
    id: row.id,
    orderId: row.order_id,
    customerId: row.customer_id ?? "",
    rating: Number(row.rating),
    comment: row.comment,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findFeedbackForOrder(orderId: string): Promise<OrderFeedback | undefined> {
  const row = await db.first<FeedbackRow>(
    "SELECT id,order_id,customer_id,rating,comment,created_at,updated_at FROM order_feedback WHERE order_id=?",
    [orderId],
  );
  return row ? mapFeedback(row) : undefined;
}

function cleanComment(value: unknown) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, 2000);
}

export async function saveFeedback(input: {
  orderId: string;
  customerId?: string;
  rating: unknown;
  comment?: unknown;
}): Promise<OrderFeedback> {
  const rating = Math.floor(Number(input.rating));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, "rating", "Escolha uma nota de 1 a 5");
  }
  const comment = cleanComment(input.comment);
  const existing = await findFeedbackForOrder(input.orderId);
  const at = new Date().toISOString();
  if (existing) {
    await db.run(
      "UPDATE order_feedback SET rating=?,comment=?,updated_at=? WHERE order_id=?",
      [rating, comment, at, input.orderId],
    );
  } else {
    await db.run(
      `INSERT INTO order_feedback
       (id,order_id,customer_id,rating,comment,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?)`,
      [randomUUID(), input.orderId, input.customerId || null, rating, comment, at, at],
    );
  }
  return (await findFeedbackForOrder(input.orderId))!;
}

export interface AdminFeedback extends OrderFeedback {
  orderReference: string;
  orderEmail: string;
  orderName: string;
}

export async function listFeedback(limit = 200): Promise<AdminFeedback[]> {
  const rows = await db.all<
    FeedbackRow & {
      order_reference: string;
      order_email: string;
      order_name: string;
    }
  >(
    `SELECT f.id,f.order_id,f.customer_id,f.rating,f.comment,f.created_at,f.updated_at,
            o.reference AS order_reference,o.email AS order_email,o.name AS order_name
     FROM order_feedback f JOIN orders o ON o.id=f.order_id
     ORDER BY f.updated_at DESC LIMIT ?`,
    [Math.max(1, Math.min(500, Math.floor(limit)))],
  );
  return rows.map((row) => ({
    ...mapFeedback(row),
    orderReference: row.order_reference,
    orderEmail: row.order_email,
    orderName: row.order_name,
  }));
}

export async function getFeedbackStats(): Promise<{ count: number; average: number }> {
  const row = await db.first<{ total: number; average: number | null }>(
    "SELECT COUNT(*) AS total, AVG(rating) AS average FROM order_feedback",
  );
  const count = Number(row?.total ?? 0);
  const average = count > 0 ? Number(row?.average ?? 0) : 0;
  return { count, average: Math.round(average * 10) / 10 };
}
