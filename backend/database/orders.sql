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
