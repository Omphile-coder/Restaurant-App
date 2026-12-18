import type { PoolClient } from "pg";
import { pool } from "../config/db";
import type { Line } from "./cartModel";
import { findOptions } from "./optionModel";
import { quote } from "../utils/price";
import { checkoutKey, problem, type Delivery } from "../utils/checkout";

async function summary(db: PoolClient, userId: number, details: Delivery) {
  const cart = await db.query("SELECT id FROM carts WHERE user_id = $1", [userId]);
  const cartId = cart.rows[0]?.id;
  if (!cartId) throw problem(400, "Cart is empty.");
  const lines = await db.query<Line>(
    "SELECT * FROM cart_items WHERE cart_id = $1 ORDER BY id",
    [cartId]
  );
  if (!lines.rows.length) throw problem(400, "Cart is empty.");

  const items = [];
  let totalCents = 0;
  for (const line of lines.rows) {
    const menu = await findOptions(line.menu_item_id, db);
    if (!menu) throw problem(409, "Menu item unavailable.");
    const result = quote(menu, line.quantity, line.option_ids);
    if (result.error !== undefined) throw problem(409, result.error);
    items.push({ lineId: line.id, name: menu.name, optionIds: line.option_ids, ...result });
    totalCents += result.totalCents;
  }
  if (!Number.isSafeInteger(totalCents)) throw problem(400, "Total too large.");
  const deliveryCents: number = (await db.query("SELECT delivery_cents FROM restaurant WHERE id=1")).rows[0]?.delivery_cents ?? 0;
  const receipt = { ...details, items, subtotalCents: totalCents, deliveryCents, totalCents: totalCents + deliveryCents };
  if (!Number.isSafeInteger(receipt.totalCents)) throw problem(400, "Total too large.");
  return { ...receipt, checkoutKey: checkoutKey(userId, receipt) };
}

export type Receipt = Awaited<ReturnType<typeof summary>>;

export async function checkout(userId: number, details: Delivery) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
    const preview = await summary(db,userId,details);
    await db.query("COMMIT");
    return preview;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally { db.release(); }
}

export async function history(userId: number, id?: number) {
  const result = await pool.query(
    `SELECT o.id, o.status, o.created_at AS "createdAt", o.address, o.delivery_cents AS "deliveryCents",
            o.total_cents::float8 AS "totalCents",
            json_agg(json_build_object(
              'itemId', i.menu_item_id, 'name', i.name, 'quantity', i.quantity,
              'unitCents', i.unit_cents, 'totalCents', i.quantity * i.unit_cents,
              'choices', i.choices) ORDER BY i.id) AS items
     FROM orders o JOIN order_items i ON i.order_id = o.id
     WHERE o.user_id = $1 AND ($2::integer IS NULL OR o.id = $2)
     GROUP BY o.id ORDER BY o.id DESC`,
    [userId, id ?? null]
  );
  return result.rows;
}
