import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Router, json, raw } from "express";
import { requireUser, requireAdmin } from "../middleware/auth";
import * as controller from "../controllers/adminController";

const router = Router();
router.use(requireUser, requireAdmin);
router.post("/photos", raw({ type: "application/octet-stream", limit: "5mb" }), async (req, res) => {
  const bytes = req.body;
  if (!Buffer.isBuffer(bytes)) return res.sendStatus(400);
  const hex = bytes.subarray(0, 8).toString("hex");
  const ext = hex.startsWith("ffd8ff")
    ? ".jpg"
    : hex === "89504e470d0a1a0a"
      ? ".png"
      : hex.startsWith("52494646") && bytes.toString("ascii", 8, 12) === "WEBP"
        ? ".webp"
        : null;
  if (!ext) return res.status(400).json({ error: "Choose a JPEG, PNG or WebP photo." });
  const image = "upload-" + randomUUID() + ext;
  await writeFile(join(__dirname, "../public/food", image), bytes, { flag: "wx" });
  res.status(201).json({ image });
});
router.get("/dashboard", controller.dashboard);
router.get("/restaurant", controller.restaurant);
router.put("/restaurant", json(), controller.saveRestaurant);
router.get("/orders", controller.orders);
router.get("/orders/:id", controller.receipt);
router.patch("/orders/:id/status", json(), controller.changeStatus);
export default router;
