import { pool } from "../config/db";
import { history } from "./orderModel";

export async function restaurant() {
  const result = await pool.query('SELECT name, address, phone, opening_hours AS "openingHours" FROM restaurant WHERE id = 1');
  return result.rows[0] ?? null;
}

export async function saveRestaurant(name: string, address: string, phone: string, hours: string) {
  const result = await pool.query(
    `INSERT INTO restaurant (name, address, phone, opening_hours) VALUES ($1,$2,$3,$4)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, address = EXCLUDED.address,
       phone = EXCLUDED.phone, opening_hours = EXCLUDED.opening_hours
     RETURNING name, address, phone, opening_hours AS "openingHours"`,
    [name, address, phone, hours]
  );
  return result.rows[0];
}

export async function orders(before: number | null) {
  const result = await pool.query(
    `SELECT o.id, o.status, o.created_at AS "createdAt", o.total_cents::float8 AS "totalCents",
            u.name, u.surname FROM orders o JOIN users u ON u.id = o.user_id
     WHERE ($1::integer IS NULL OR o.id < $1) ORDER BY o.id DESC LIMIT 50`, [before]
  );
  return result.rows;
}

export async function receipt(id: number) {
  const owner = await pool.query("SELECT user_id FROM orders WHERE id = $1", [id]);
  if (!owner.rowCount) return null;
  return (await history(owner.rows[0].user_id, id))[0];
}

export async function changeStatus(id: number, status: string) {
  const result = await pool.query(
    `UPDATE orders SET status = $2 WHERE id = $1 AND (
       (status = 'placed' AND $2 IN ('preparing','cancelled')) OR
       (status = 'preparing' AND $2 IN ('ready','cancelled')) OR
       (status = 'ready' AND $2 = 'delivered')
     ) RETURNING id, status`, [id, status]
  );
  if (result.rowCount) return result.rows[0];
  const found = await pool.query("SELECT 1 FROM orders WHERE id = $1", [id]);
  return found.rowCount ? "conflict" : null;
}
