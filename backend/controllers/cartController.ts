import { createHash, randomBytes } from "node:crypto";
import type { RequestHandler } from "express";
import * as carts from "../models/cartModel";
import { findOptions } from "../models/optionModel";
import { parseId } from "../utils/menuValidation";
import { quote } from "../utils/price";

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const startGuest: RequestHandler = async (_req, res) => {
  const guestToken = randomBytes(32).toString("hex");
  await carts.createGuest(digest(guestToken));
  res.status(201).json({ guestToken });
};

export const identify: RequestHandler = async (req, res, next) => {
  if (res.locals.user) {
    res.locals.cartId = await carts.customerCart(res.locals.user.id);
  } else {
    const token = req.get("X-Cart-Token");
    if (token) res.locals.cartId = await carts.guestCart(digest(token));
  }
  if (!res.locals.cartId) return res.status(401).json({ error: "Sign in or start a guest cart." });
  next();
};

async function price(line: carts.Line) {
  const menu = await findOptions(line.menu_item_id);
  if (!menu) return { error: "Item unavailable." };
  const result = quote(menu, line.quantity, line.option_ids);
  if ("error" in result) return result;
  return { ...result, name: menu.name };
}

export const view: RequestHandler = async (_req, res) => {
  const lines = await carts.list(res.locals.cartId);
  const items = [];
  let totalCents = 0;
  for (const line of lines) {
    const result = await price(line);
    if ("error" in result) {
      return res.status(409).json({ error: result.error, lineId: line.id });
    }
    items.push({ lineId: line.id, ...result });
    totalCents += result.totalCents;
  }
  if (!Number.isSafeInteger(totalCents)) return res.status(400).json({ error: "Total too large." });
  res.json({ items, totalCents });
};
