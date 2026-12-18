import { Router, raw } from "express";
import { requireUser } from "../middleware/auth";
import { confirm } from "../services/paystack";

const router = Router();
const valid = (v: unknown): v is string => typeof v === "string" && /^lp-[a-f0-9-]{36}$/.test(v);
router.get("/:ref", requireUser, async (req, res) => {
  if (!valid(req.params.ref)) return res.sendStatus(400);
  res.json(await confirm(req.params.ref, res.locals.user.id));
});
export default router;
