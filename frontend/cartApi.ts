import { api } from "./api";
import type { Selection } from "./customisation";
import { guestVault } from "./vault";

export class CartSessionEnded extends Error {}

async function guestToken(signal: AbortSignal) {
  const existing = await guestVault.read();
  if (existing) return existing;
  const response = await fetch(api + "/cart/guest", { method: "POST", signal });
  if (!response.ok) throw new Error("Could not start a guest cart.");
  const { guestToken } = await response.json();
  if (typeof guestToken !== "string" || !guestToken) throw new Error("Invalid guest cart.");
  await guestVault.write(guestToken);
  return guestToken;
}

export async function claimGuest(token: string, signal: AbortSignal) {
  const guest = await guestVault.read();
  if (!guest) return;
  const response = await fetch(api + "/cart/claim", {
    method: "POST", signal,
    headers: { Authorization: "Bearer " + token, "X-Cart-Token": guest },
  });
  if (!response.ok && response.status !== 404) throw new Error("Could not transfer your guest cart. Please sign in again.");
  await guestVault.clear();
}

export async function addItem(selection: Selection, token: string | undefined, signal: AbortSignal, lineId?: number): Promise<number> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  else headers["X-Cart-Token"] = await guestToken(signal);
  const response = await fetch(api + "/cart/items" + (lineId ? "/" + lineId : ""), {
    method: lineId ? "PATCH" : "POST", headers, signal, body: JSON.stringify(selection),
  });
  if (response.status === 401) {
    if (token) throw new CartSessionEnded();
    await guestVault.clear();
    throw new Error("Your guest cart expired. Please add the item again.");
  }
  if (!response.ok) throw new Error("Could not add this item. Check your selections and try again.");
  const line = await response.json();
  return line.totalCents;
}
