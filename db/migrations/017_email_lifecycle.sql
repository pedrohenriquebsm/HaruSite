-- Fila idempotente de e-mails, preferências/descadastro, recuperação de
-- carrinho abandonado e avaliação pós-compra.
CREATE TABLE email_deliveries (
  id text PRIMARY KEY,
  kind text NOT NULL,
  category text NOT NULL CHECK (category IN ('transactional','lifecycle','recovery')),
  dedupe_key text NOT NULL UNIQUE,
  order_id text,
  customer_id text,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed','cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  scheduled_for text NOT NULL,
  claimed_at text,
  sent_at text,
  resend_id text,
  last_error text NOT NULL DEFAULT '',
  payload_json text NOT NULL DEFAULT '{}',
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX email_deliveries_due_idx ON email_deliveries(status, scheduled_for);
CREATE INDEX email_deliveries_order_idx ON email_deliveries(order_id, created_at);

CREATE TABLE email_opt_outs (
  email text PRIMARY KEY,
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE cart_recoveries (
  id text PRIMARY KEY,
  customer_id text,
  email text NOT NULL,
  cart_hash text NOT NULL,
  items_json text NOT NULL DEFAULT '[]',
  subtotal_cents integer NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','recovered','expired','opted_out')),
  last_activity_at text NOT NULL,
  stage1_sent_at text,
  stage2_sent_at text,
  opened_at text,
  recovered_order_id text,
  recovered_at text,
  token_hash text UNIQUE,
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX cart_recoveries_status_idx ON cart_recoveries(status, last_activity_at);
CREATE INDEX cart_recoveries_email_idx ON cart_recoveries(email, status);

CREATE TABLE order_feedback (
  id text PRIMARY KEY,
  order_id text NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  customer_id text,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL DEFAULT '',
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
