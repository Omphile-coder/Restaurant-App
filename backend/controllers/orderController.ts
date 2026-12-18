import type { RequestHandler } from "express";
import * as orders from "../models/orderModel";
import { start } from "../services/paystack";
import { delivery } from "../utils/checkout";
import { parseId } from "../utils/menuValidation";

export const preview: RequestHandler = async (req, res) => {
  const user = res.locals.user;
  const details = delivery(req.body, user);
  res.json(await orders.checkout(user.id, details));
};

export const place: RequestHandler = async (req, res) => {
  const user = res.locals.user;
  const details = delivery(req.body, user);
  const key = req.body?.checkoutKey;
  if (typeof key !== "string" || !key) {
    return res.status(400).json({ error: "Preview checkout first." });
  }
  const local = req.socket.localAddress?.replace(/^::ffff:/, "");
  const devCallback =
    process.env.NODE_ENV !== "production" && local && req.socket.localPort
      ? "http://" +
        (local.includes(":") ? "[" + local + "]" : local) +
        ":" +
        req.socket.localPort +
        "/payments/callback"
      : undefined;
  const order = await start(user, details, key, devCallback);
  res.status(201).json(order);
};

export const list: RequestHandler = async (_req, res) => {
  res.json(await orders.history(res.locals.user.id));
};

export const get: RequestHandler = async (req, res) => {
  const id = parseId(String(req.params.id));
  if (!id) return res.status(400).json({ error: "Invalid order ID." });
  const [order] = await orders.history(res.locals.user.id, id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  res.json(order);
};
