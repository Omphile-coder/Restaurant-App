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

export type Order = {
  id: number; status: string; totalCents: number; createdAt: string;
  items: { name: string; quantity: number; totalCents: number }[];
};
