-- Optional development samples. Existing dishes and prices are preserved.
INSERT INTO categories (name) VALUES ('Bakes'), ('Meals'), ('Drinks')
ON CONFLICT (name) DO NOTHING;

INSERT INTO menu_items (name, description, price, image, category_id)
SELECT sample.name, sample.description, sample.price, sample.image, categories.id
FROM (VALUES
  ('Paw-Print Cinnamon Bun', 'Warm cinnamon and cream cheese icing', 4.80, 'bun.png', 'Bakes'),
  ('Tuna-free Toastie', 'Cheddar, tomato, sourdough', 7.50, 'toastie.png', 'Meals'),
  ('Catpuccino', 'Cocoa paw print on top', 4.50, 'cappuccino.png', 'Drinks')
) AS sample(name, description, price, image, category)
JOIN categories ON categories.name = sample.category
ON CONFLICT (category_id, name) DO NOTHING;
