-- Cupons promocionais no banco (percentual, valor fixo ou frete grátis),
-- resgates por pedido e o limite automático de frete grátis.
CREATE TABLE coupons (
  id text PRIMARY KEY,
  code text NOT NULL COLLATE NOCASE,
  description text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('percent','fixed','free_shipping')),
  value integer NOT NULL DEFAULT 0 CHECK (value >= 0),
  min_subtotal_cents integer NOT NULL DEFAULT 0 CHECK (min_subtotal_cents >= 0),
  max_discount_cents integer CHECK (max_discount_cents IS NULL OR max_discount_cents >= 0),
  starts_at text,
  ends_at text,
  usage_limit integer CHECK (usage_limit IS NULL OR usage_limit > 0),
  usage_limit_per_customer integer CHECK (usage_limit_per_customer IS NULL OR usage_limit_per_customer > 0),
  first_order_only integer NOT NULL DEFAULT 0 CHECK (first_order_only IN (0,1)),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  active integer NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (kind <> 'percent' OR (value >= 1 AND value <= 100)),
  CHECK (kind <> 'fixed' OR value > 0),
  CHECK (starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at)
);

CREATE UNIQUE INDEX coupons_code_idx ON coupons(code COLLATE NOCASE);

CREATE TABLE coupon_redemptions (
  id text PRIMARY KEY,
  coupon_id text NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  order_id text NOT NULL,
  order_reference text NOT NULL DEFAULT '',
  customer_id text,
  email text NOT NULL DEFAULT '',
  code text NOT NULL,
  discount_cents integer NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','applied','released')),
  released_reason text NOT NULL DEFAULT '',
  created_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  applied_at text,
  released_at text
);

CREATE UNIQUE INDEX coupon_redemptions_order_idx ON coupon_redemptions(order_id);
CREATE UNIQUE INDEX coupon_redemptions_reference_idx ON coupon_redemptions(order_reference) WHERE order_reference <> '';
CREATE INDEX coupon_redemptions_coupon_idx ON coupon_redemptions(coupon_id, status);
CREATE INDEX coupon_redemptions_customer_idx ON coupon_redemptions(customer_id, created_at);

CREATE TABLE promotion_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  free_shipping_threshold_cents integer CHECK (free_shipping_threshold_cents IS NULL OR free_shipping_threshold_cents >= 0),
  updated_at text NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT OR IGNORE INTO promotion_settings(id, free_shipping_threshold_cents) VALUES (1, NULL);
