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

export async function claimGuest(hash: string, destination: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const source = await client.query("SELECT id FROM carts WHERE guest_hash = $1 FOR UPDATE", [hash]);
    const id = source.rows[0]?.id;
    if (id) {
      await client.query("UPDATE cart_items SET cart_id = $1 WHERE cart_id = $2", [destination, id]);
      await client.query("DELETE FROM carts WHERE id = $1", [id]);
    }
    await client.query("COMMIT");
    return Boolean(id);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function list(cartId: number) {
  const result = await pool.query<Line>("SELECT * FROM cart_items WHERE cart_id = $1 ORDER BY id", [cartId]);
  return result.rows;
}

export async function add(cartId: number, itemId: number, quantity: number, options: number[]) {
  const result = await pool.query<Line>(
    "INSERT INTO cart_items (cart_id, menu_item_id, quantity, option_ids) VALUES ($1, $2, $3, $4) RETURNING *",
    [cartId, itemId, quantity, options]
  );
  return result.rows[0];
}

export async function edit(cartId: number, line: Line, quantity: number, options: number[]) {
  const result = await pool.query<Line>(
    `UPDATE cart_items SET quantity = $1, option_ids = $2
     WHERE cart_id = $3 AND id = $4 AND quantity = $5 AND option_ids = $6 RETURNING *`,
    [quantity, options, cartId, line.id, line.quantity, line.option_ids]
  );
  return result.rows[0];
}

export async function remove(cartId: number, lineId: number) {
  const result = await pool.query("DELETE FROM cart_items WHERE cart_id = $1 AND id = $2", [cartId, lineId]);
  return result.rowCount === 1;
}

export async function clear(cartId: number) {
  await pool.query("DELETE FROM cart_items WHERE cart_id = $1", [cartId]);
}
