import { Router, json } from "express";
import { requireUser } from "../middleware/auth";
import * as controller from "../controllers/orderController";

const router = Router();
router.use(requireUser);
router.post("/", json(), controller.place);
router.get("/", controller.list);
router.get("/:id", controller.get);
export default router;
