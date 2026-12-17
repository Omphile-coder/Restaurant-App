import { api } from "./api";

export const cards = { "demo-visa": "Demo Visa", "demo-mastercard": "Demo Mastercard" };
export const emptyForm = {
  name: "", surname: "", email: "", password: "", contactNumber: "", address: "",
  testCard: "demo-visa" as keyof typeof cards,
};
export type Form = typeof emptyForm;
export type Session = { email: string; token: string; expiresAt: number };
