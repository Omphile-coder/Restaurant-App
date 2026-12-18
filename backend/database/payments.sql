-- Preserve historical values on existing installations. New rows never need card data.
DO $$
DECLARE rel text;
BEGIN
  FOREACH rel IN ARRAY ARRAY['users','orders'] LOOP
    IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=rel::regclass AND attname='test_card' AND NOT attisdropped) THEN
      EXECUTE format('ALTER TABLE %I ALTER COLUMN test_card DROP NOT NULL',rel);
    END IF;
  END LOOP;
END $$;
ALTER TABLE restaurant ADD COLUMN IF NOT EXISTS delivery_cents integer NOT NULL DEFAULT 0 CHECK (delivery_cents >= 0);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_cents integer NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS payments (
  reference text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  checkout_key text NOT NULL,
  snapshot jsonb NOT NULL,
  email text NOT NULL,
  payment_url text,
  order_id integer UNIQUE REFERENCES orders(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, checkout_key)
);
