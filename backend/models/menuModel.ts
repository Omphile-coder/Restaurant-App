import { pool } from "../config/db";
import type { MenuInput, MenuItem } from "../types/menuTypes";

// Both routes return the same fields. Convert NUMERIC prices to JSON numbers.
const menuQuery = `
  SELECT m.id, m.name, c.name AS category, m.description,
         m.price::float8 AS price, m.image
  FROM menu_items AS m
  JOIN categories AS c ON m.category_id = c.id
`;

export async function findAll() {
  const result = await pool.query<MenuItem>(`${menuQuery} ORDER BY m.id`);
  return result.rows;
}

export async function findById(id: number) {
  const result = await pool.query<MenuItem>(`${menuQuery} WHERE m.id = $1`, [id]);
  return result.rows[0];
}

function values(item: MenuInput) {
  return [item.name, item.description, item.price, item.image, item.category];
}

export async function insert(item: MenuInput) {
  const result = await pool.query<MenuItem>(
    `INSERT INTO menu_items (name, description, price, image, category_id)
     SELECT $1, $2, $3, $4, id FROM categories WHERE name = $5
     RETURNING id, name, description, price::float8 AS price, image, $5::text AS category`,
    values(item)
  );
  return result.rows[0];
}

export async function update(id: number, item: MenuInput) {
  const result = await pool.query<MenuItem>(
    `UPDATE menu_items AS m
     SET name = $1, description = $2, price = $3, image = $4, category_id = c.id
     FROM categories AS c
     WHERE c.name = $5 AND m.id = $6
     RETURNING m.id, m.name, m.description, m.price::float8 AS price, m.image, c.name AS category`,
    [...values(item), id]
  );
  return result.rows[0];
}

export async function exists(id: number) {
  const result = await pool.query("SELECT 1 FROM menu_items WHERE id = $1", [id]);
  return result.rowCount === 1;
}

export async function remove(id: number) {
  const result = await pool.query("DELETE FROM menu_items WHERE id = $1", [id]);
  return result.rowCount === 1;
}
