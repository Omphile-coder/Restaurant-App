import type { RequestHandler } from "express";
import * as admin from "../models/adminModel";
import { parseId } from "../utils/menuValidation";

export const dashboard: RequestHandler = async (_req, res) => {
  res.json(await admin.dashboard());
};

export const restaurant: RequestHandler = async (_req, res) => {
  res.json(await admin.restaurant());
};

export const saveRestaurant: RequestHandler = async (req, res) => {
  const { name, address, phone, openingHours } = req.body ?? {};
  const fee = req.body?.deliveryCents ?? 0;
  if (!Number.isSafeInteger(fee) || fee < 0 || fee > 1000000) return res.status(400).json({error:"Invalid delivery fee."});
  const fields = [name, address, phone, openingHours];
  if (fields.some(v => typeof v !== "string" || !v.trim() || v.length > 250 || v.includes("\0"))) {
    return res.status(400).json({ error: "Provide name, address, phone and openingHours (1-250 characters each)." });
  }
  res.json(await admin.saveRestaurant(name.trim(), address.trim(), phone.trim(), openingHours.trim(), fee));
};

export const orders: RequestHandler = async (req, res) => {
  const raw = req.query.before;
  const before = typeof raw === "string" ? parseId(raw) : null;
  if (raw !== undefined && !before) return res.status(400).json({ error: "Invalid bookmark." });
  res.json(await admin.orders(before));
};

export const receipt: RequestHandler = async (req, res) => {
  const id = parseId(String(req.params.id));
  if (!id) return res.status(400).json({ error: "Invalid order ID." });
  const order = await admin.receipt(id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  res.json(order);
};

export const changeStatus: RequestHandler = async (req, res) => {
  const id = parseId(String(req.params.id));
  const status = req.body?.status;
  if (!id || !["preparing", "ready", "delivered", "cancelled"].includes(status)) {
    return res.status(400).json({ error: "Invalid order ID or status." });
  }
  const updated = await admin.changeStatus(id, status);
  if (!updated) return res.status(404).json({ error: "Order not found." });
  if (updated === "conflict") return res.status(409).json({ error: "Status change not allowed." });
  res.json(updated);
};
