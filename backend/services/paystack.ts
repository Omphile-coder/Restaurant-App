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

export async function confirm(ref: string, owner?: number) {
  const payment = (
    await pool.query("SELECT * FROM payments WHERE reference=$1 AND ($2::integer IS NULL OR user_id=$2)", [
      ref,
      owner ?? null,
    ])
  ).rows[0];
  if (!payment) throw problem(404, "Payment not found.");
  if (payment.order_id) return { orderId: payment.order_id };
  const data = await paystack("verify/" + encodeURIComponent(ref));
  if (data.reference === ref && ["failed", "abandoned"].includes(data.status)) {
    await pool.query("UPDATE payments SET checkout_key=reference WHERE reference=$1 AND order_id IS NULL", [
      ref,
    ]);
  }
  if (data.status !== "success") return { status: data.status };
  const receipt: Receipt = payment.snapshot;
  if (
    data.reference !== ref ||
    data.currency !== "ZAR" ||
    data.amount !== receipt.totalCents ||
    data.customer?.email?.toLowerCase() !== payment.email.toLowerCase() ||
    (secret().startsWith("sk_live_") && data.domain !== "live")
  )
    throw problem(409, "Payment details do not match this order.");

  // A callback, webhook and phone may all verify the same payment simultaneously.
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const locked = (await db.query("SELECT order_id FROM payments WHERE reference=$1 FOR UPDATE", [ref]))
      .rows[0];
    if (locked.order_id) {
      await db.query("COMMIT");
      return { orderId: locked.order_id };
    }
    const orderId = (
      await db.query(
        "INSERT INTO orders(user_id,address,total_cents,delivery_cents) VALUES($1,$2,$3,$4) RETURNING id",
        [payment.user_id, receipt.address, receipt.totalCents, receipt.deliveryCents],
      )
    ).rows[0].id;
    for (const item of receipt.items) {
      await db.query(
        `INSERT INTO order_items(order_id,menu_item_id,name,quantity,unit_cents,choices)
        VALUES($1,$2,$3,$4,$5,$6)`,
        [orderId, item.itemId, item.name, item.quantity, item.unitCents, JSON.stringify(item.choices)],
      );
      await db.query(
        `DELETE FROM cart_items i USING carts c WHERE i.cart_id=c.id AND c.user_id=$1
        AND i.id=$2 AND i.quantity=$3 AND i.option_ids=$4`,
        [payment.user_id, item.lineId, item.quantity, item.optionIds],
      );
    }
    await db.query("UPDATE payments SET order_id=$1 WHERE reference=$2", [orderId, ref]);
    await db.query("COMMIT");
    return { orderId };
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
