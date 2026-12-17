import { Router, json } from "express";
import { requireUser, requireAdmin } from "../middleware/auth";
import * as controller from "../controllers/adminController";

const router = Router();
router.use(requireUser, requireAdmin);
router.get("/dashboard", controller.dashboard);
router.get("/restaurant", controller.restaurant);
router.put("/restaurant", json(), controller.saveRestaurant);
router.get("/orders", controller.orders);
router.get("/orders/:id", controller.receipt);
router.patch("/orders/:id/status", json(), controller.changeStatus);
export default router;
