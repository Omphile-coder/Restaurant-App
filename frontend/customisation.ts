export type Choice = { id: number; name: string; extraCents: number };
export type Group = { id: number; name: string; minimum: number; maximum: number; options: Choice[] };
export type Options = { id: number; baseCents: number; groups: Group[] };
export type Selection = { itemId: number; quantity: number; optionIds: number[] };

export function defaults(groups: Group[]) {
  return groups.flatMap(group => group.options.filter(o => o.extraCents === 0).slice(0, group.minimum).map(o => o.id));
}

export function chosen(group: Group, ids: number[]) {
  return group.options.filter(option => ids.includes(option.id));
}

export function toggle(group: Group, ids: number[], id: number) {
  const current = chosen(group, ids);
  if (!group.options.some(o => o.id === id) || group.maximum === 0) return ids;
  if (ids.includes(id)) {
    if (group.minimum === 1 && group.maximum === 1) return ids;
    return ids.filter(value => value !== id);
  }
  if (group.maximum === 1) {
    return [...ids.filter(value => !current.some(o => o.id === value)), id];
  }
  return current.length < group.maximum ? [...ids, id] : ids;
}

export function rand(cents: number) {
  return "R" + (cents / 100).toFixed(2);
}
