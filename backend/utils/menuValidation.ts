import type { MenuInput } from "../types/menuTypes";

export function parseId(rawId: string) {
  const id = Number(rawId);
  return /^[1-9][0-9]*$/.test(rawId) && id <= 2147483647 ? id : null;
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && !value.includes("\0");
}

export function parseMenuItem(body: Partial<MenuInput> | undefined) {
  const { name, description, price, image, category } = body ?? {};

  if (!isText(name) || !isText(description) || !isText(image) || !isText(category)) {
    return { error: "Provide a name, description, image and category." };
  }

  // Match the database's NUMERIC(10, 2) column.
  if (typeof price !== "number" || !/^\d{1,8}(\.\d{1,2})?$/.test(String(price))) {
    return { error: "Use a price from 0 to 99999999.99 with up to two decimal places." };
  }

  return { item: { name: name.trim(), description: description.trim(), price, image: image.trim(), category: category.trim() } };
}
