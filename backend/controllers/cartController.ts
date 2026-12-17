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

export const claim: RequestHandler = async (req, res) => {
  const token = req.get("X-Cart-Token");
  if (!token) return res.status(400).json({ error: "Guest token required." });
  const moved = await carts.claimGuest(digest(token), res.locals.cartId);
  if (!moved) return res.status(404).json({ error: "Guest cart unavailable." });
  res.status(204).end();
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
  if (_req.method === "POST" && !lines.length) return res.status(400).json({ error: "Cart is empty." });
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

export const save: RequestHandler = async (req, res) => {
  const cartId = res.locals.cartId;
  const body = req.body ?? {};
  const editing = req.method === "PATCH";
  let old: carts.Line | undefined;
  if (editing) {
    const id = parseId(String(req.params.lineId));
    if (!id) return res.status(400).json({ error: "Invalid line ID." });
    old = (await carts.list(cartId)).find(line => line.id === id);
    if (!old) return res.status(404).json({ error: "Cart item not found." });
    if (body.quantity === undefined && body.optionIds === undefined) {
      return res.status(400).json({ error: "Send quantity or optionIds." });
    }
  }

  const itemId = old ? old.menu_item_id : body.itemId;
  if (!Number.isInteger(itemId) || itemId < 1 || itemId > 2147483647) {
    return res.status(400).json({ error: "Invalid item ID." });
  }
  const quantity = body.quantity === undefined ? old?.quantity ?? 1 : body.quantity;
  const optionIds = body.optionIds === undefined ? old?.option_ids ?? [] : body.optionIds;
  const result = await price({ id: old?.id ?? 0, menu_item_id: itemId, quantity, option_ids: optionIds });
  if ("error" in result) return res.status(400).json({ error: result.error });

  const line = old
    ? await carts.edit(cartId, old, quantity, optionIds)
    : await carts.add(cartId, itemId, quantity, optionIds);
  if (!line) return res.status(409).json({ error: "Cart changed. Refresh and retry." });
  res.status(old ? 200 : 201).json({ lineId: line.id, ...result });
};

export const remove: RequestHandler = async (req, res) => {
  const id = parseId(String(req.params.lineId));
  if (!id) return res.status(400).json({ error: "Invalid line ID." });
  const removed = await carts.remove(res.locals.cartId, id);
  if (!removed) return res.status(404).json({ error: "Cart item not found." });
  res.status(204).end();
};

export const clear: RequestHandler = async (_req, res) => {
  await carts.clear(res.locals.cartId);
  res.status(204).end();
};
