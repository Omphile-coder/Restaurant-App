// Load Express and create the server application.
import express, { type Response } from "express";
import { pool } from "./config/db";

const app = express();

// Each object in this array represents one menu item.
type MenuItem = {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  image: string;
};

// Both routes return the same fields. Convert NUMERIC prices to JSON numbers.
const menuQuery = `
  SELECT m.id, m.name, c.name AS category, m.description,
         m.price::float8 AS price, m.image
  FROM menu_items AS m
  JOIN categories AS c ON m.category_id = c.id
`;

app.get("/menu", async (req, res) => {
  try {
    const result = await pool.query<MenuItem>(`${menuQuery} ORDER BY m.id`);
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: "Could not load the menu." });
  }
});

function parseId(rawId: string) {
  const id = Number(rawId);
  return /^[1-9][0-9]*$/.test(rawId) && id <= 2147483647 ? id : null;
}

app.get("/menu/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid menu item ID." });
  }

  try {
    const result = await pool.query<MenuItem>(
      `${menuQuery} WHERE m.id = $1`,
      [id]
    );
    const item = result.rows[0];

    if (!item) {
      return res.status(404).json({ error: "Menu item not found." });
    }

    res.json(item);
  } catch {
    res.status(500).json({ error: "Could not load the menu item." });
  }
});

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && !value.includes("\0");
}

function parseMenuItem(body: Partial<MenuItem> | undefined) {
  const { name, description, price, image, category } = body ?? {};

  if (!isText(name) || !isText(description) || !isText(image) || !isText(category)) {
    return { error: "Provide a name, description, image and category." };
  }

  // Match the database's NUMERIC(10, 2) column.
  if (typeof price !== "number" || !/^\d{1,8}(\.\d{1,2})?$/.test(String(price))) {
    return { error: "Use a price from 0 to 99999999.99 with up to two decimal places." };
  }

  return { values: [name.trim(), description.trim(), price, image.trim(), category.trim()] };
}

function writeError(res: Response, error: unknown, action: string) {
  if (error instanceof Error && "code" in error && error.code === "23505") {
    return res.status(409).json({ error: "This item already exists in that category." });
  }
  res.status(500).json({ error: `Could not ${action} the menu item.` });
}

// Local development only. Require admin access before exposing writes publicly.
app.post("/menu", express.json(), async (req, res) => {
  const input = parseMenuItem(req.body);
  if ("error" in input) return res.status(400).json({ error: input.error });

  try {
    const result = await pool.query<MenuItem>(
      `INSERT INTO menu_items (name, description, price, image, category_id)
       SELECT $1, $2, $3, $4, id FROM categories WHERE name = $5
       RETURNING id, name, description, price::float8 AS price, image, $5::text AS category`,
      input.values
    );

    const item = result.rows[0];
    if (!item) {
      return res.status(400).json({ error: "Unknown category." });
    }

    res.status(201).json(item);
  } catch (error) {
    writeError(res, error, "add");
  }
});

app.put("/menu/:id", express.json(), async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid menu item ID." });
  }

  const input = parseMenuItem(req.body);
  if ("error" in input) return res.status(400).json({ error: input.error });

  try {
    const result = await pool.query<MenuItem>(
      `UPDATE menu_items AS m
       SET name = $1, description = $2, price = $3, image = $4, category_id = c.id
       FROM categories AS c
       WHERE c.name = $5 AND m.id = $6
       RETURNING m.id, m.name, m.description, m.price::float8 AS price, m.image, c.name AS category`,
      [...input.values, id]
    );

    const item = result.rows[0];
    if (!item) {
      // Either the category or the menu item did not match.
      const existing = await pool.query("SELECT 1 FROM menu_items WHERE id = $1", [id]);
      if (!existing.rowCount) {
        return res.status(404).json({ error: "Menu item not found." });
      }
      return res.status(400).json({ error: "Unknown category." });
    }

    res.json(item);
  } catch (error) {
    writeError(res, error, "update");
  }
});

app.delete("/menu/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid menu item ID." });
  }

  try {
    const result = await pool.query(
      "DELETE FROM menu_items WHERE id = $1",
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Menu item not found." });
    }

    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Could not delete the menu item." });
  }
});

// Listen for requests on this computer.
app.listen(3000, "127.0.0.1", () => {
  console.log("Open http://127.0.0.1:3000/menu");
});
