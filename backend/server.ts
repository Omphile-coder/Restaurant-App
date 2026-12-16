// Load Express and create the server application.
import express from "express";
import { pool } from "./db";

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

app.get("/menu/:id", async (req, res) => {
  const rawId = req.params.id;
  const id = Number(rawId);

  // Only accept positive decimal IDs that fit a PostgreSQL INTEGER.
  if (!/^[1-9][0-9]*$/.test(rawId) || id > 2147483647) {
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

function isValidPrice(price: unknown): boolean {
  // Match the database's NUMERIC(10, 2) column.
  return !(typeof price !== "number" || !/^\d{1,8}(\.\d{1,2})?$/.test(String(price)));
}

// Listen for requests on this computer.
app.listen(3000, "127.0.0.1", () => {
  console.log("Open http://127.0.0.1:3000/menu");
});
