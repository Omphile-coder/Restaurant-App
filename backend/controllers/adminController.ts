import type { RequestHandler } from "express";
import * as admin from "../models/adminModel";
import { parseId } from "../utils/menuValidation";

export const restaurant: RequestHandler = async (_req, res) => {
  res.json(await admin.restaurant());
};
