import type { PoolClient } from "pg";
import { pool } from "../config/db";
import type { Line } from "./cartModel";
import { findOptions } from "./optionModel";
import { quote } from "../utils/price";
import { checkoutKey, problem, type Delivery } from "../utils/checkout";

async function summary(db: PoolClient, userId: number, details: Delivery, placing: boolean) {
  const cart = await db.query("SELECT id FROM carts WHERE user_id = $1" + (placing ? " FOR UPDATE" : ""), [userId]);
  const cartId = cart.rows[0]?.id;
  if (!cartId) throw problem(400, "Cart is empty.");
  const lines = await db.query<Line>(
    "SELECT * FROM cart_items WHERE cart_id = $1 ORDER BY id" + (placing ? " FOR UPDATE" : ""),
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
    items.push({ lineId: line.id, name: menu.name, ...result });
    totalCents += result.totalCents;
  }
  if (!Number.isSafeInteger(totalCents)) throw problem(400, "Total too large.");
  const receipt = { ...details, items, totalCents };
  return { ...receipt, checkoutKey: checkoutKey(userId, receipt) };
}

export async function checkout(userId: number, details: Delivery, key?: string) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
    const preview = await summary(db, userId, details, key !== undefined);
    if (key === undefined) {
      await db.query("COMMIT");
      return preview;
    }
    if (preview.checkoutKey !== key) throw problem(409, "Checkout changed. Preview again.");

    const saved = await db.query(
      `INSERT INTO orders (user_id, address, test_card, total_cents)
       VALUES ($1, $2, $3, $4)
       RETURNING id, status, created_at AS "createdAt"`,
      [userId, details.address, details.testCard, preview.totalCents]
    );
    const order = saved.rows[0];
    for (const item of preview.items) {
      await db.query(
        `INSERT INTO order_items (order_id, menu_item_id, name, quantity, unit_cents, choices)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [order.id, item.itemId, item.name, item.quantity, item.unitCents, JSON.stringify(item.choices)]
      );
    }
    const ids = preview.items.map(item => item.lineId);
    await db.query("DELETE FROM cart_items WHERE id = ANY($1::int[])", [ids]);
    await db.query("COMMIT");
    return { ...order, ...details, items: preview.items, totalCents: preview.totalCents };
  } catch (error) {
    await db.query("ROLLBACK");
    if (error instanceof Error && "code" in error && error.code === "40001") {
      throw problem(409, "Cart changed. Preview again.");
    }
    throw error;
  } finally {
    db.release();
  }
}
