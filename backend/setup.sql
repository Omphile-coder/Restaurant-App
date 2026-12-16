CREATE TABLE IF NOT EXISTS categories (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  image TEXT NOT NULL,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  UNIQUE (category_id, name)
);

INSERT INTO categories (name)
VALUES ('Burgers'), ('Drinks'), ('Desserts')
ON CONFLICT (name) DO NOTHING;
