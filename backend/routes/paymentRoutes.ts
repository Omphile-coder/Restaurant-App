import { Router, raw } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { requireUser } from "../middleware/auth";
import { confirm } from "../services/paystack";
import { pool } from "../config/db";

const router = Router();
const valid = (v: unknown): v is string => typeof v === "string" && /^lp-[a-f0-9-]{36}$/.test(v);
router.post("/webhook", raw({ type: "application/json" }), async (req, res) => {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key || !Buffer.isBuffer(req.body)) return res.sendStatus(400);
  const expected = createHmac("sha512", key).update(req.body).digest();
  const actual = Buffer.from(req.get("x-paystack-signature") || "", "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return res.sendStatus(401);
  const event = JSON.parse(req.body.toString());
  if (event.event === "charge.success" && valid(event.data?.reference)) {
    const result = await confirm(event.data.reference);
    if (!result.orderId) return res.sendStatus(503);
  }
  res.sendStatus(200);
});
router.get("/callback", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!valid(req.query.reference)) return res.sendStatus(400);
  const result = await confirm(req.query.reference);
  const message = result.orderId ? "Payment confirmed." : "Payment pending.";
  res.set("Referrer-Policy", "no-referrer");
  res.type("html").send(`<!doctype html><meta name="viewport" content="width=device-width">
    <title>Loaf &amp; Purr</title><h1>${message}</h1>
    <p>You can close this window and return to Loaf &amp; Purr.</p>
    <script>window.close()</script>`);
});
router.get("/latest", requireUser, async (_req, res) => {
  const result = await pool.query(
    "SELECT reference, payment_url AS url, snapshot->>'address' AS address, (snapshot->>'totalCents')::float8 AS amount, order_id AS \"orderId\" FROM payments WHERE user_id=$1 AND checkout_key<>reference AND payment_url IS NOT NULL ORDER BY created_at DESC LIMIT 1",
    [res.locals.user.id],
  );
  const payment = result.rows[0];
  res.json(payment?.orderId ? { orderId: payment.orderId } : (payment ?? null));
});
router.get("/:ref", requireUser, async (req, res) => {
  if (!valid(req.params.ref)) return res.sendStatus(400);
  res.json(await confirm(req.params.ref, res.locals.user.id));
});
export default router;
