import type { RequestHandler } from "express";
import * as orders from "../models/orderModel";
import { delivery } from "../utils/checkout";

export const preview: RequestHandler = async (req, res) => {
  const user = res.locals.user;
  const details = delivery(req.body, user);
  res.json(await orders.checkout(user.id, details));
};
