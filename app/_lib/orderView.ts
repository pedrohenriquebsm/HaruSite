import { PRODUCTS } from "@/app/_data/products";
import type { OrderEvent } from "./orderEvents";
import type { OrderRecord } from "./store";

export interface OrderLineView {
  id?: string;
  title?: string;
  quantity?: number;
  unit_price?: number;
}

export interface OrderAddressView {
  name?: string;
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  district?: string;
  city?: string;
  uf?: string;
  whatsapp?: string;
}

export function parseOrderJson<T>(value: string, fallback: T): T {
  try {
    const parsed = JSON.parse(value || "");
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

export function parseOrderItems(order: OrderRecord): OrderLineView[] {
  const items = parseOrderJson<OrderLineView[]>(order.itemsJson, []);
  return Array.isArray(items) ? items : [];
}

export function parseOrderAddress(order: OrderRecord): OrderAddressView {
  return parseOrderJson<OrderAddressView>(order.addressJson, {});
}

/** Itens do pedido que ainda existem no catálogo, prontos para recomprar. */
export function reorderLines(order: OrderRecord): { slug: string; qty: number }[] {
  const result: { slug: string; qty: number }[] = [];
  for (const item of parseOrderItems(order)) {
    const product = PRODUCTS.find((p) => p.id === item.id && p.available);
    const qty = Math.max(1, Math.min(9, Math.floor(Number(item.quantity) || 1)));
    if (product) result.push({ slug: product.slug, qty });
  }
  return result;
}

export interface TimelineEntry {
  key: string;
  type: string;
  at: string;
  actor: string;
  message: string;
}

const EVENT_LABEL: Record<string, string> = {
  created: "order.tl.created",
  payment_status: "order.tl.payment",
  shipping_status: "order.tl.shipping",
  return_requested: "order.tl.returnRequested",
  return_status: "order.tl.returnStatus",
  refund: "order.tl.refund",
  cancel: "order.tl.cancel",
};

export function eventTypeKey(type: string) {
  return EVENT_LABEL[type] || "order.tl.event";
}

/**
 * Linha do tempo do pedido: eventos gravados desde a migração 015 e, para
 * pedidos antigos, marcos derivados das colunas de data do próprio pedido.
 */
export function buildOrderTimeline(order: OrderRecord, events: OrderEvent[]): TimelineEntry[] {
  const entries: TimelineEntry[] = events
    .filter((event) => event.type !== "shipping_status" || event.message !== "pending")
    .map((event) => ({
      key: event.id,
      type: event.type,
      at: event.createdAt,
      actor: event.actor,
      message: event.message,
    }));
  const has = (type: string) => entries.some((entry) => entry.type === type);
  if (!entries.length) {
    entries.push({
      key: `created-${order.id}`,
      type: "created",
      at: order.createdAt,
      actor: "system",
      message: "created",
    });
  }
  if (order.paidAt && !entries.some((entry) => entry.type === "payment_status" && entry.message.includes("approved"))) {
    entries.push({
      key: `paid-${order.id}`,
      type: "payment_status",
      at: order.paidAt,
      actor: "system",
      message: "approved",
    });
  }
  if (order.shippedAt && !has("shipped-fallback") && !entries.some((entry) => entry.type === "shipping_status" && entry.message === "shipped")) {
    entries.push({
      key: `shipped-${order.id}`,
      type: "shipping_status",
      at: order.shippedAt,
      actor: "admin",
      message: "shipped",
    });
  }
  if (order.deliveredAt && !entries.some((entry) => entry.type === "shipping_status" && entry.message === "delivered")) {
    entries.push({
      key: `delivered-${order.id}`,
      type: "shipping_status",
      at: order.deliveredAt,
      actor: "system",
      message: "delivered",
    });
  }
  return entries.sort((a, b) => a.at.localeCompare(b.at));
}
