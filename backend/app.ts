import { join } from "node:path";
import adminRoutes from "./routes/adminRoutes";
import orderRoutes from "./routes/orderRoutes";
import cartRoutes from "./routes/cartRoutes";
import express from "express";
import menuRoutes from "./routes/menuRoutes";
import authRoutes from "./routes/authRoutes";
import type { ErrorRequestHandler } from "express";

export const app = express();
app.use("/images/food", express.static(join(__dirname, "public", "food"), {
  index: false,
  redirect: false,
  maxAge: "1h",
}));
app.use("/auth", authRoutes);
app.use("/menu", menuRoutes);
app.use("/cart", cartRoutes);
app.use("/orders", orderRoutes);

app.use("/admin", adminRoutes);

const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.checkoutMessage) return res.status(error.status).json({ error: error.checkoutMessage });
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  res.status(status).json({ error: status === 500 ? "Server error." : "Invalid request." });
};
app.use(handleError);
