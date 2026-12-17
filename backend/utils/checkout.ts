import { createHash } from "node:crypto";

type Defaults = { id: number; address: string; testCard: string };
export type Delivery = { address: string; testCard: string };

export function delivery(body: unknown, user: Defaults): Delivery {
  const input = body === undefined ? {} : body;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw problem(400, "Send a JSON object.");
  }
  const address = "address" in input ? input.address : user.address;
  const testCard = "testCard" in input ? input.testCard : user.testCard;
  if (typeof address !== "string" || !address.trim() || address.includes("\0")) {
    throw problem(400, "Provide a delivery address.");
  }
  if (testCard !== "demo-visa" && testCard !== "demo-mastercard") {
    throw problem(400, "Choose a demo card.");
  }
  return { address: address.trim(), testCard };
}

export function problem(status: number, message: string) {
  return Object.assign(new Error(message), { status, checkoutMessage: message });
}

export function checkoutKey(userId: number, summary: object) {
  return createHash("sha256").update(JSON.stringify([userId, summary])).digest("hex");
}
