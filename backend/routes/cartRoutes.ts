import { Router, json } from "express";
import { rateLimit } from "express-rate-limit";
import { requireUser } from "../middleware/auth";
import * as cart from "../controllers/cartController";

const router = Router();
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.post("/checkout", requireUser, cart.identify, cart.view);
export default router;
