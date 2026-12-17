CREATE TABLE IF NOT EXISTS option_groups (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  minimum INTEGER NOT NULL CHECK (minimum >= 0),
  maximum INTEGER NOT NULL CHECK (maximum >= minimum),
  UNIQUE (menu_item_id, name)
);

CREATE TABLE IF NOT EXISTS menu_options (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES option_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  extra_cents INTEGER NOT NULL DEFAULT 0 CHECK (extra_cents >= 0),
  UNIQUE (group_id, name)
);

INSERT INTO option_groups (menu_item_id, name, minimum, maximum)
SELECT m.id, g.name, g.minimum, g.maximum
FROM menu_items m JOIN categories c ON c.id = m.category_id
CROSS JOIN (VALUES
  ('Sides', 1, 1), ('Drinks', 0, 1),
  ('Extras', 0, 3), ('Remove ingredients', 0, 2)
) AS g(name, minimum, maximum)
WHERE m.name = 'Beef Burger' AND c.name = 'Burgers'
ON CONFLICT (menu_item_id, name) DO NOTHING;

INSERT INTO menu_options (group_id, name, extra_cents)
SELECT g.id, o.label, o.cents
FROM option_groups g
JOIN menu_items m ON m.id = g.menu_item_id
JOIN categories c ON c.id = m.category_id
JOIN (VALUES
  ('Sides', 'Chips', 0), ('Sides', 'Pap', 0), ('Sides', 'Salad', 0),
  ('Drinks', 'Coke', 1500), ('Drinks', 'Lemonade', 2000),
  ('Extras', 'Extra cheese', 1000), ('Extras', 'Extra patty', 2500),
  ('Extras', 'Extra sauce', 500),
  ('Remove ingredients', 'No tomato', 0), ('Remove ingredients', 'No lettuce', 0)
) AS o(heading, label, cents) ON o.heading = g.name
WHERE m.name = 'Beef Burger' AND c.name = 'Burgers'
ON CONFLICT (group_id, name) DO NOTHING;
