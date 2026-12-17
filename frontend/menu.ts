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
