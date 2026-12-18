import { networkInterfaces } from "node:os";
import { join } from "node:path";
import adminRoutes from "./routes/adminRoutes";
import paymentRoutes from "./routes/paymentRoutes";
import orderRoutes from "./routes/orderRoutes";
import cartRoutes from "./routes/cartRoutes";
import express from "express";
import menuRoutes from "./routes/menuRoutes";
import authRoutes from "./routes/authRoutes";
import type { ErrorRequestHandler } from "express";

export const app = express();
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (origin && (origin === process.env.WEB_ORIGIN ||
      (process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1|[0-9.]+):808[1-9]$/.test(origin)
        && (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:") || Object.values(networkInterfaces()).flat().some(addr => addr && origin === "http://" + addr.address + ":" + origin.split(":")[2]))))) {
    res.vary("Origin");
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Cart-Token");
    res.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    if (req.method === "OPTIONS") return res.sendStatus(204);
  }
  next();
});
app.use("/images/food", express.static(join(__dirname, "public", "food"), {
  index: false,
  redirect: false,
  maxAge: "1h",
}));
app.use("/auth", authRoutes);
app.use("/menu", menuRoutes);
app.use("/cart", cartRoutes);
app.use("/orders", orderRoutes);
app.use("/payments", paymentRoutes);

app.use("/admin", adminRoutes);

const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.checkoutMessage) return res.status(error.status).json({ error: error.checkoutMessage });
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  res.status(status).json({ error: status === 500 ? "Server error." : "Invalid request." });
};
app.use(handleError);
