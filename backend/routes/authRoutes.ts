import { Router, json } from "express";
import { rateLimit } from "express-rate-limit";
import { register, login } from "../controllers/authController";

const router = Router();
const attempts = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 });
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.post("/register", attempts, json(), register);
router.post("/login", attempts, json(), login);
export default router;
