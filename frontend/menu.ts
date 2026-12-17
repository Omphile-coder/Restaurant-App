import { Platform } from "react-native";

export type Food = {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  image: string;
};

const host = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
const api = process.env.EXPO_PUBLIC_API_URL ?? "http://" + host + ":3000";

export async function getMenu(signal: AbortSignal): Promise<Food[]> {
  const response = await fetch(api + "/menu", { signal });
  if (!response.ok) throw new Error("Menu unavailable");
  const foods: Food[] = await response.json();
  if (!Array.isArray(foods)) throw new Error("Invalid menu");
  return foods;
}

export function foodImageUrl(filename: string) {
  if (!/^[a-z0-9_-]+\.(jpe?g|png|webp)$/i.test(filename)) return null;
  return api.replace(/\/+$/, "") + "/images/food/" + filename;
}

export function groupMenu(foods: Food[]) {
  const groups = new Map<string, Food[]>();
  for (const food of foods) {
    const items = groups.get(food.category) ?? [];
    items.push(food);
    groups.set(food.category, items);
  }
  return Array.from(groups, ([title, data]) => ({ title, data }));
}

export async function getFood(id: number, signal: AbortSignal): Promise<Food | null> {
  const response = await fetch(api + "/menu/" + id, { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Could not load dish");
  const food = await response.json();
  if (food?.id !== id || typeof food.name !== "string" || typeof food.description !== "string" ||
      typeof food.category !== "string" || typeof food.image !== "string" || !Number.isFinite(food.price)) {
    throw new Error("Invalid dish");
  }
  return food;
}
