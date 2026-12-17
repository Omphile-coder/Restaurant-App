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
