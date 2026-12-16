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

-- Look up each category by name so we never have to guess its ID.
INSERT INTO menu_items (name, description, price, image, category_id)
VALUES
  ('Beef Burger', 'Beef, lettuce and tomato', 85, 'burger.jpg',
   (SELECT id FROM categories WHERE name = 'Burgers')),
  ('Lemonade', 'Fresh lemon and mint', 25, 'lemonade.jpg',
   (SELECT id FROM categories WHERE name = 'Drinks')),
  ('Chocolate Cake', 'Chocolate sponge and ganache', 45, 'cake.jpg',
   (SELECT id FROM categories WHERE name = 'Desserts'))
ON CONFLICT (category_id, name) DO NOTHING;
