CREATE TABLE IF NOT EXISTS orders (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  address TEXT NOT NULL CHECK (btrim(address) <> ''),
  test_card TEXT NOT NULL CHECK (test_card IN ('demo-visa', 'demo-mastercard')),
  status TEXT NOT NULL DEFAULT 'placed' CHECK (status IN ('placed','preparing','ready','delivered','cancelled')),
  total_cents BIGINT NOT NULL CHECK (total_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders(user_id, id DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  menu_item_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  unit_cents BIGINT NOT NULL CHECK (unit_cents >= 0),
  choices JSONB NOT NULL CHECK (jsonb_typeof(choices) = 'array')
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items(order_id);
