import { pool } from "../config/db";
import { history } from "./orderModel";

export async function restaurant() {
  const result = await pool.query('SELECT name, address, phone, opening_hours AS "openingHours", delivery_cents AS "deliveryCents" FROM restaurant WHERE id = 1');
  return result.rows[0] ?? null;
}

export async function saveRestaurant(name: string, address: string, phone: string, hours: string, fee: number) {
  const result = await pool.query(
    `INSERT INTO restaurant (name, address, phone, opening_hours, delivery_cents) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, address = EXCLUDED.address,
       phone = EXCLUDED.phone, opening_hours = EXCLUDED.opening_hours, delivery_cents = EXCLUDED.delivery_cents
     RETURNING name, address, phone, opening_hours AS "openingHours", delivery_cents AS "deliveryCents"`,
    [name, address, phone, hours, fee]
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

export async function dashboard() {
  const result = await pool.query(`
    WITH sales AS (
      SELECT id, total_cents, created_at AT TIME ZONE 'Africa/Johannesburg' AS local_time
      FROM orders WHERE status = 'delivered'
    ), periods AS (
      SELECT unit, start_time, step
      FROM (VALUES ('day', 6, interval '1 day'), ('week', 7, interval '1 week')) AS ranges(unit, back, step)
      CROSS JOIN LATERAL generate_series(
        date_trunc(unit, now() AT TIME ZONE 'Africa/Johannesburg') - back * step,
        date_trunc(unit, now() AT TIME ZONE 'Africa/Johannesburg'), step
      ) AS dates(start_time)
    ), chart AS (
      SELECT unit, start_time, json_build_object('start', to_char(start_time,'YYYY-MM-DD'),
        'totalCents', COALESCE(sum(total_cents),0)) AS point
      FROM periods LEFT JOIN sales ON local_time >= start_time AND local_time < start_time + step
      GROUP BY unit, start_time
    ), popular AS (
      SELECT menu_item_id AS "itemId", (array_agg(name ORDER BY i.id DESC))[1] AS name, sum(quantity) AS quantity
      FROM order_items i JOIN sales s ON s.id = i.order_id
      GROUP BY menu_item_id ORDER BY quantity DESC, menu_item_id LIMIT 5
    )
    SELECT (SELECT count(*)::int FROM users WHERE role = 'customer') AS customers,
           (SELECT count(*)::int FROM orders) AS orders,
           (SELECT COALESCE(sum(total_cents),0)::float8 FROM sales) AS "revenueCents",
           COALESCE((SELECT json_agg(p ORDER BY quantity DESC, "itemId") FROM popular p),'[]') AS "popularItems",
           json_agg(point ORDER BY start_time) FILTER (WHERE unit = 'day') AS daily,
           json_agg(point ORDER BY start_time) FILTER (WHERE unit = 'week') AS weekly
    FROM chart`);
  return result.rows[0];
}
