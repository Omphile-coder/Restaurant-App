import { Router, json } from "express";
import * as controller from "../controllers/menuController";
import { requireUser, requireAdmin } from "../middleware/auth";

const router = Router();

router.get("/", controller.listItems);
router.get("/:id", controller.getItem);

// Only administrators can change the menu.
router.post("/", requireUser, requireAdmin, json(), controller.createItem);
router.put("/:id", requireUser, requireAdmin, json(), controller.updateItem);
router.delete("/:id", requireUser, requireAdmin, controller.deleteItem);

export default router;
