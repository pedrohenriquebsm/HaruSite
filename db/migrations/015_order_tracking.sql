-- Histórico de eventos do pedido para a linha do tempo do cliente e do admin.
-- Eventos são registro de auditoria: nascem junto das transições de status e
-- nunca são editados. Datas em ISO-8601 UTC de largura fixa.
CREATE TABLE order_events (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  type text NOT NULL,
  actor text NOT NULL DEFAULT 'system' CHECK (actor IN ('system','customer','admin')),
  message text NOT NULL DEFAULT '',
  metadata_json text NOT NULL DEFAULT '{}',
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX order_events_order_idx ON order_events(order_id, created_at);
CREATE INDEX orders_customer_created_idx ON orders(customer_id, created_at);
