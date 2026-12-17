import { api } from "./api";

export const cards = { "demo-visa": "Demo Visa", "demo-mastercard": "Demo Mastercard" };
export const emptyForm = {
  name: "", surname: "", email: "", password: "", contactNumber: "", address: "",
  testCard: "demo-visa" as keyof typeof cards,
};
export type Form = typeof emptyForm;
export type Session = { email: string; token: string; expiresAt: number };

export function validate(form: Form, registering: boolean) {
  if (registering && (!form.name.trim() || !form.surname.trim())) return "Enter your first name and surname.";
  const email = form.email.trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
  if (!form.password) return "Enter your password.";
  if (!registering) return "";
  if ([...form.password].length < 15 || new TextEncoder().encode(form.password).length > 72) {
    return "Use at least 15 characters and at most 72 UTF-8 bytes for your password.";
  }
  if (!/^\+?[0-9]{7,15}$/.test(form.contactNumber.trim())) return "Enter 7 to 15 digits, optionally starting with +.";
  if (!form.address.trim()) return "Enter your delivery address.";
  return "";
}

export async function submitAccount(form: Form, registering: boolean, signal: AbortSignal): Promise<Session | null> {
  const email = form.email.trim().toLowerCase();
  const body = registering ? { ...form, email } : { email, password: form.password };
  const path = "/auth/register";
  const response = await fetch(api + path, {
    method: "POST", signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.status !== 201) throw new Error("Registration failed.");
  return null;
}
