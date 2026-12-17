import type { Request, Response } from "express";
import { findOptions } from "../models/optionModel";
import { parseId } from "../utils/menuValidation";
import { quote } from "../utils/price";

export async function getOptions(req: Request<{ id: string }>, res: Response) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid menu item ID." });
  const menu = await findOptions(id);
  if (!menu) return res.status(404).json({ error: "Menu item not found." });
  res.json(menu);
}

export async function preview(req: Request<{ id: string }>, res: Response) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid menu item ID." });
  const menu = await findOptions(id);
  if (!menu) return res.status(404).json({ error: "Menu item not found." });
  const { quantity, optionIds } = req.body ?? {};
  const result = quote(menu, quantity, optionIds);
  if ("error" in result) return res.status(400).json(result);
  res.json(result);
}
