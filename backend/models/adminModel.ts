import { pool } from "../config/db";
import { history } from "./orderModel";

export async function restaurant() {
  const result = await pool.query('SELECT name, address, phone, opening_hours AS "openingHours" FROM restaurant WHERE id = 1');
  return result.rows[0] ?? null;
}
