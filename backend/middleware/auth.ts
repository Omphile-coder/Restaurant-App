import type { RequestHandler } from "express";
import { readToken } from "../config/token";
import { findProfile } from "../models/userModel";

export const requireUser: RequestHandler = async (req, res, next) => {
  const token = req.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: "Sign in first." });
  let id: number;
  try {
    id = readToken(token);
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
  const user = await findProfile(id);
  if (!user) return res.status(401).json({ error: "Account unavailable." });
  res.locals.user = user;
  res.set("Cache-Control", "no-store");
  next();
};

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (res.locals.user?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
};
