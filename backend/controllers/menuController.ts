import type { Request, Response } from "express";
import * as menu from "../models/menuModel";
import { parseId, parseMenuItem } from "../utils/menuValidation";

function writeError(res: Response, error: unknown, action: string) {
  if (error instanceof Error && "code" in error && error.code === "23505") {
    return res.status(409).json({ error: "This item already exists in that category." });
  }
  res.status(500).json({ error: `Could not ${action} the menu item.` });
}

export async function listItems(req: Request, res: Response) {
  try {
    const items = await menu.findAll();
    res.json(items);
  } catch {
    res.status(500).json({ error: "Could not load the menu." });
  }
}

export async function getItem(req: Request<{ id: string }>, res: Response) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid menu item ID." });
  }

  try {
    const item = await menu.findById(id);

    if (!item) {
      return res.status(404).json({ error: "Menu item not found." });
    }

    res.json(item);
  } catch {
    res.status(500).json({ error: "Could not load the menu item." });
  }
}

export async function createItem(req: Request, res: Response) {
  const input = parseMenuItem(req.body);
  if ("error" in input) return res.status(400).json({ error: input.error });

  try {
    const item = await menu.insert(input.item);

    if (!item) {
      return res.status(400).json({ error: "Unknown category." });
    }

    res.status(201).json(item);
  } catch (error) {
    writeError(res, error, "add");
  }
}

export async function updateItem(req: Request<{ id: string }>, res: Response) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid menu item ID." });
  }

  const input = parseMenuItem(req.body);
  if ("error" in input) return res.status(400).json({ error: input.error });

  try {
    const item = await menu.update(id, input.item);

    if (!item) {
      // Either the category or the menu item did not match.
      const found = await menu.exists(id);
      if (!found) {
        return res.status(404).json({ error: "Menu item not found." });
      }
      return res.status(400).json({ error: "Unknown category." });
    }

    res.json(item);
  } catch (error) {
    writeError(res, error, "update");
  }
}

export async function deleteItem(req: Request<{ id: string }>, res: Response) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid menu item ID." });
  }

  try {
    const removed = await menu.remove(id);

    if (!removed) {
      return res.status(404).json({ error: "Menu item not found." });
    }

    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Could not delete the menu item." });
  }
}
