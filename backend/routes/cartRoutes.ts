import { preview } from "../controllers/orderController";
import { Router, json } from "express";
import { rateLimit } from "express-rate-limit";
import { requireUser } from "../middleware/auth";
import * as cart from "../controllers/cartController";

const router = Router();
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.post("/guest", rateLimit({ windowMs: 900000, limit: 30 }), cart.startGuest);
router.post("/claim", requireUser, cart.identify, cart.claim);
router.post("/checkout", requireUser, json(), preview);
router.use((req, res, next) => {
  if (req.get("Authorization") !== undefined) return requireUser(req, res, next);
  next();
});
router.use(cart.identify);
router.get("/", cart.view);
router.post("/items", json(), cart.save);
router.patch("/items/:lineId", json(), cart.save);
router.delete("/items/:lineId", cart.remove);
router.delete("/", cart.clear);
export default router;
