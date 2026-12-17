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
