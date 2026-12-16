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

app.get("/menu", async (req, res) => {
  try {
    // pg returns NUMERIC as text. Keep the API price a JSON number.
    const result = await pool.query<MenuItem>(`
      SELECT m.id, m.name, c.name AS category, m.description,
             m.price::float8 AS price, m.image
      FROM menu_items AS m
      JOIN categories AS c ON m.category_id = c.id
      ORDER BY m.id
    `);
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: "Could not load the menu." });
  }
});

// Listen for requests on this computer.
app.listen(3000, "127.0.0.1", () => {
  console.log("Open http://127.0.0.1:3000/menu");
});


