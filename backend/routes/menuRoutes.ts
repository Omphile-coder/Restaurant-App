import { Router, json } from "express";
import * as controller from "../controllers/menuController";

const router = Router();

router.get("/", controller.listItems);
router.get("/:id", controller.getItem);

// Require admin access before exposing writes publicly.
router.post("/", json(), controller.createItem);
router.put("/:id", json(), controller.updateItem);
router.delete("/:id", controller.deleteItem);

export default router;
