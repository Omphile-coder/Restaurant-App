import { api } from "./api";
import type { Form } from "./account";

export type Profile = Omit<Form, "password">;
export const fields = [
  ["name", "First name"],
  ["surname", "Surname"],
  ["email", "Email"],
  ["contactNumber", "Contact number"],
  ["address", "Delivery address"],
] as const;

export function changes(saved: Profile, draft: Profile) {
  const patch: Partial<Profile> = {};
  for (const [key, label] of fields) {
    let value = draft[key].trim();
    if (!value || value.includes("\0")) throw new Error("Check the " + label.toLowerCase() + " field.");
    if (key === "email") {
      value = value.toLowerCase();
      if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error("Enter a valid email address.");
    }
    if (key === "contactNumber") {
      value = value.replace(/\s/g, "");
      if (!/^\+?[0-9]{7,15}$/.test(value)) throw new Error("Enter 7 to 15 digits with an optional leading +.");
    }
    if (value !== saved[key]) patch[key] = value;
  }
  if (draft.testCard !== saved.testCard) patch.testCard = draft.testCard;
  return patch;
}

export type Order = {
  id: number; status: string; totalCents: number; createdAt: string;
  items: { name: string; quantity: number; totalCents: number }[];
};

export class SessionEnded extends Error {}

export async function request<T>(path: "/auth/me" | "/orders", token: string, signal: AbortSignal, patch?: Partial<Profile>): Promise<T> {
  const response = await fetch(api + path, {
    method: patch ? "PATCH" : "GET",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: patch ? JSON.stringify(patch) : undefined,
    signal,
  });
  if (response.status === 401 || (path === "/auth/me" && response.status === 404)) throw new SessionEnded();
  if (response.status === 409) throw new Error("That email is already registered.");
  if (response.status === 400) throw new Error("Check your profile details.");
  if (!response.ok) throw new Error("Service unavailable. Please try again.");
  return response.json();
}
