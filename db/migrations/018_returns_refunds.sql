-- Devoluções, cancelamentos e reembolsos ligados ao Mercado Pago.
ALTER TABLE orders ADD COLUMN refunded_cents integer NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0);
ALTER TABLE orders ADD COLUMN cancelled_at text;

CREATE TABLE order_returns (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id text,
  kind text NOT NULL CHECK (kind IN ('cancellation','return')),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','rejected','received','refunded','closed','cancelled')),
  reason text NOT NULL DEFAULT '',
  details text NOT NULL DEFAULT '',
  items_json text NOT NULL DEFAULT '[]',
  requested_amount_cents integer NOT NULL DEFAULT 0 CHECK (requested_amount_cents >= 0),
  approved_amount_cents integer CHECK (approved_amount_cents IS NULL OR approved_amount_cents >= 0),
  return_tracking text NOT NULL DEFAULT '',
  admin_note text NOT NULL DEFAULT '',
  requested_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  reviewed_at text,
  approved_at text,
  rejected_at text,
  received_at text,
  refunded_at text,
  closed_at text,
  cancelled_at text,
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX order_returns_order_idx ON order_returns(order_id, created_at);
CREATE INDEX order_returns_status_idx ON order_returns(status, created_at);

CREATE TABLE order_refunds (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  return_id text REFERENCES order_returns(id) ON DELETE SET NULL,
  payment_id text NOT NULL DEFAULT '',
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','succeeded','failed','cancelled')),
  reason text NOT NULL DEFAULT '',
  idempotency_key text NOT NULL UNIQUE,
  mp_refund_id text,
  error text NOT NULL DEFAULT '',
  requested_by text NOT NULL DEFAULT 'admin' CHECK (requested_by IN ('admin','system','customer')),
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  succeeded_at text
);

CREATE INDEX order_refunds_order_idx ON order_refunds(order_id, created_at);
CREATE INDEX order_refunds_return_idx ON order_refunds(return_id, status);

-- Uma garantia no banco: o total de reembolsos ativos/concluídos nunca passa
-- do total do pedido.
CREATE TRIGGER order_refunds_limit_insert
BEFORE INSERT ON order_refunds
WHEN (SELECT COALESCE(SUM(amount_cents), 0) FROM order_refunds
      WHERE order_id = NEW.order_id AND status IN ('pending','processing','succeeded')) + NEW.amount_cents
     > (SELECT total_cents FROM orders WHERE id = NEW.order_id)
BEGIN
  SELECT RAISE(ABORT, 'order_refund_limit');
END;

CREATE TRIGGER order_refunds_limit_update
BEFORE UPDATE OF amount_cents, status ON order_refunds
WHEN NEW.status IN ('pending','processing','succeeded')
 AND (SELECT COALESCE(SUM(amount_cents), 0) FROM order_refunds
      WHERE order_id = NEW.order_id AND id <> NEW.id AND status IN ('pending','processing','succeeded')) + NEW.amount_cents
     > (SELECT total_cents FROM orders WHERE id = NEW.order_id)
BEGIN
  SELECT RAISE(ABORT, 'order_refund_limit');
END;
