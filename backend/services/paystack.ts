import { randomUUID } from "node:crypto";
import { pool } from "../config/db";
import { problem } from "../utils/checkout";
import { checkout, type Receipt } from "../models/orderModel";

function secret() {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key) throw problem(503, "Paystack is not configured on the restaurant server.");
  return key;
}

async function paystack(path: string, body?: object) {
  const key = secret();
  try {
    const response = await fetch("https://api.paystack.co/transaction/" + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const json = await response.json();
    if (response.ok && json.status && json.data) return json.data;
  } catch {
    /* Never expose upstream secrets or transport details. */
  }
  throw problem(502, "Could not reach Paystack. Check the payment status before retrying.");
}

export async function start(
  user: { id: number; email: string },
  details: { address: string },
  key: string,
  devCallback?: string,
) {
  const snapshot = await checkout(user.id, details);
  if (key !== snapshot.checkoutKey) throw problem(409, "Cart changed. Review your order again.");
  if (snapshot.totalCents <= 0) throw problem(400, "Order must have a positive total.");
  const configured = process.env.PAYSTACK_CALLBACK_URL?.trim();
  const callback = configured || (secret().startsWith("sk_test_") ? devCallback : undefined);
  if (!callback || (configured && !configured.startsWith("https://")))
    throw problem(503, "Configure an HTTPS payment callback.");
  secret();
  const ref = "lp-" + randomUUID();
  const inserted = await pool.query(
    `INSERT INTO payments(reference,user_id,checkout_key,snapshot,email)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT(user_id,checkout_key) DO NOTHING RETURNING reference`,
    [ref, user.id, key, snapshot, user.email],
  );
  if (!inserted.rowCount) {
    const existing = (
      await pool.query("SELECT * FROM payments WHERE user_id=$1 AND checkout_key=$2", [user.id, key])
    ).rows[0];
    if (existing?.order_id) throw problem(409, "Order already paid. Check your order history.");
    if (existing?.payment_url) return { reference: existing.reference, url: existing.payment_url, callback };
    throw problem(409, "Checkout is starting. Try again shortly.");
  }
  try {
    const data = await paystack("initialize", {
      reference: ref,
      amount: snapshot.totalCents,
      currency: "ZAR",
      email: user.email,
      callback_url: callback,
      metadata: { restaurantReference: ref },
    });
    const url = new URL(data.authorization_url);
    if (
      data.reference !== ref ||
      url.origin !== "https://checkout.paystack.com" ||
      url.username ||
      url.password
    )
      throw problem(502, "Invalid payment link.");
    await pool.query("UPDATE payments SET payment_url=$2 WHERE reference=$1", [ref, url.href]);
    return {
      reference: ref,
      url: url.href,
      callback,
      address: snapshot.address,
      amount: snapshot.totalCents,
    };
  } catch (error) {
    await pool.query("DELETE FROM payments WHERE reference=$1 AND payment_url IS NULL AND order_id IS NULL", [
      ref,
    ]);
    throw error;
  }
}
