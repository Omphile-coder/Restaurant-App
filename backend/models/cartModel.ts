import { pool } from "../config/db";

export type Line = { id: number; menu_item_id: number; quantity: number; option_ids: number[] };

export async function createGuest(hash: string) {
  await pool.query("INSERT INTO carts (guest_hash) VALUES ($1)", [hash]);
}

export async function guestCart(hash: string) {
  const result = await pool.query("SELECT id FROM carts WHERE guest_hash = $1", [hash]);
  return result.rows[0]?.id;
}

export async function customerCart(userId: number): Promise<number> {
  const result = await pool.query(
    `INSERT INTO carts (user_id) VALUES ($1)
     ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
     RETURNING id`, [userId]
  );
  return result.rows[0].id;
}
