import { randomUUID } from "node:crypto";
import { db } from "./db";

export type OrderEventActor = "system" | "customer" | "admin";

export interface OrderEvent {
  id: string;
  orderId: string;
  type: string;
  actor: OrderEventActor;
  message: string;
  metadataJson: string;
  createdAt: string;
}

interface OrderEventRow {
  id: string;
  order_id: string;
  type: string;
  actor: OrderEventActor;
  message: string;
  metadata_json: string;
  created_at: string;
}

function mapEvent(row: OrderEventRow): OrderEvent {
  return {
    id: row.id,
    orderId: row.order_id,
    type: row.type,
    actor: row.actor,
    message: row.message,
    metadataJson: row.metadata_json,
    createdAt: row.created_at,
  };
}

/**
 * Registra um marco na linha do tempo do pedido. Best-effort: auditoria nunca
 * pode derrubar checkout, webhook ou painel; falha fica no log do servidor.
 */
export async function recordOrderEvent(input: {
  orderId: string;
  type: string;
  actor?: OrderEventActor;
  message?: string;
  metadata?: unknown;
}): Promise<void> {
  try {
    await db.run(
      `INSERT INTO order_events(id,order_id,type,actor,message,metadata_json,created_at)
       VALUES (?,?,?,?,?,?,?)`,
      [
        randomUUID(),
        input.orderId,
        input.type.slice(0, 80),
        input.actor || "system",
        String(input.message || "").slice(0, 500),
        JSON.stringify(input.metadata ?? {}),
        new Date().toISOString(),
      ],
    );
  } catch (error) {
    console.error(
      "Falha ao registrar evento do pedido:",
      input.orderId,
      input.type,
      error instanceof Error ? error.message : "erro",
    );
  }
}

export async function listOrderEvents(orderId: string): Promise<OrderEvent[]> {
  const rows = await db.all<OrderEventRow>(
    `SELECT id,order_id,type,actor,message,metadata_json,created_at
     FROM order_events WHERE order_id=? ORDER BY created_at ASC, id ASC`,
    [orderId],
  );
  return rows.map(mapEvent);
}
