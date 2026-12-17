import type { RequestHandler } from "express";
import * as orders from "../models/orderModel";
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
  const order = await orders.checkout(user.id, details, key);
  res.status(201).json(order);
};
