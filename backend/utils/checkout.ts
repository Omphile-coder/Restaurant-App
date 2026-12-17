type Defaults = { id: number; address: string; testCard: string };
export type Delivery = { address: string; testCard: string };

export function delivery(body: unknown): Delivery {
  const input = body === undefined ? {} : body;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw problem(400, "Send a JSON object.");
  }
  const address = "address" in input ? input.address : undefined;
  const testCard = "testCard" in input ? input.testCard : undefined;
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
