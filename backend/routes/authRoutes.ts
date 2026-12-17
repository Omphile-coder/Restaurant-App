import { Router, json } from "express";
import { rateLimit } from "express-rate-limit";
import { register, login, me, updateMe } from "../controllers/authController";
import { requireUser } from "../middleware/auth";

const router = Router();
const attempts = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 });
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.post("/register", attempts, json(), register);
router.post("/login", attempts, json(), login);
router.get("/me", requireUser, me);
router.patch("/me", requireUser, json(), updateMe);
export default router;
