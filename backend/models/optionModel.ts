import type { PoolClient } from "pg";
import { pool } from "../config/db";

type Choice = { id: number; name: string; extraCents: number };
type Group = { id: number; name: string; minimum: number; maximum: number; options: Choice[] };
export type OptionMenu = { id: number; name: string; image: string; baseCents: number; groups: Group[] };

export async function findOptions(id: number, db: Pick<PoolClient, "query"> = pool): Promise<OptionMenu | undefined> {
  const result = await db.query<OptionMenu>(
    `SELECT m.id, m.name, m.image, (m.price * 100)::float8 AS "baseCents",
       COALESCE(json_agg(g ORDER BY g.id) FILTER (WHERE g.id IS NOT NULL), '[]') AS groups
     FROM menu_items m
     LEFT JOIN (
       SELECT og.id, og.name, og.minimum, og.maximum,
         COALESCE(json_agg(json_build_object(
           'id', o.id, 'name', o.name, 'extraCents', o.extra_cents
         ) ORDER BY o.id) FILTER (WHERE o.id IS NOT NULL), '[]') AS options
       FROM option_groups og
       LEFT JOIN menu_options o ON o.group_id = og.id
       WHERE og.menu_item_id = $1
       GROUP BY og.id
     ) g ON true
     WHERE m.id = $1
     GROUP BY m.id`,
    [id]
  );
  return result.rows[0];
}
