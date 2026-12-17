import type { OptionMenu } from "../models/optionModel";

export function quote(menu: OptionMenu, quantity: number, optionIds: number[]) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    return { error: "Quantity must be an integer from 1 to 99." };
  }
  if (!Array.isArray(optionIds) || !optionIds.every(Number.isSafeInteger)) {
    return { error: "Send an array of numeric option IDs." };
  }
  const selected = new Set(optionIds);
  if (selected.size !== optionIds.length) return { error: "Duplicate option." };

  let unitCents = menu.baseCents;
  const choices = menu.groups.flatMap(group => group.options);
  const picked = choices.filter(choice => selected.has(choice.id));
  if (picked.length !== selected.size) return { error: "Unknown option for this item." };

  for (const group of menu.groups) {
    const count = group.options.filter(choice => selected.has(choice.id)).length;
    if (count < group.minimum || count > group.maximum) {
      return { error: `${group.name} requires ${group.minimum} to ${group.maximum} selections.` };
    }
  }

  for (const choice of picked) unitCents += choice.extraCents;
  const totalCents = unitCents * quantity;
  if (!Number.isSafeInteger(totalCents)) return { error: "Total too large." };
  return { itemId: menu.id, quantity, choices: picked, unitCents, totalCents };
}
