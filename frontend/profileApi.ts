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
    patch[key] = value;
  }
  patch.testCard = draft.testCard;
  return patch;
}

export type Order = {
  id: number; status: string; totalCents: number; createdAt: string;
  items: { name: string; quantity: number; totalCents: number }[];
};
