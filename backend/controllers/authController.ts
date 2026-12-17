import { parseChanges } from "../utils/profileValidation";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { createUser, findCredentials, updateProfile } from "../models/userModel";
import { issueToken } from "../config/token";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function validPassword(value: unknown): value is string {
  return typeof value === "string" && [...value].length >= 15 && Buffer.byteLength(value) <= 72;
}

export async function register(req: Request, res: Response) {
  const body = req.body ?? {};
  const email = text(body.email).toLowerCase();
  const name = text(body.name);
  const surname = text(body.surname);
  const contactNumber = text(body.contactNumber);
  const address = text(body.address);
  const testCard = text(body.testCard);
  if (!name || !surname || !address || !/^\+?[0-9]{7,15}$/.test(contactNumber)) {
    return res.status(400).json({ error: "Provide name, surname, address and a contact number with 7 to 15 digits." });
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Provide a valid email." });
  }
  if (!["demo-visa", "demo-mastercard"].includes(testCard)) {
    return res.status(400).json({ error: "Choose demo-visa or demo-mastercard." });
  }
  if (!validPassword(body.password)) {
    return res.status(400).json({ error: "Use at least 15 characters and at most 72 UTF-8 bytes." });
  }
  const passwordHash = await bcrypt.hash(body.password, 12);
  const user = await createUser({ email, passwordHash, name, surname, contactNumber, address, testCard });
  if (!user) return res.status(409).json({ error: "Email already registered." });
  res.status(201).json(user);
}

const dummyHash = bcrypt.hashSync("unused dummy credential", 12);

export async function login(req: Request, res: Response) {
  const email = text(req.body?.email).toLowerCase();
  const password = req.body?.password;
  if (!email || !validPassword(password)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  const user = await findCredentials(email);
  const matches = await bcrypt.compare(password, user?.password_hash ?? dummyHash);
  if (!user || !matches) return res.status(401).json({ error: "Invalid email or password." });
  res.json({ token: issueToken(user.id), expiresIn: 900 });
}

export function me(_req: Request, res: Response) {
  res.json(res.locals.user);
}

export async function updateMe(req: Request, res: Response) {
  const changes = parseChanges(req.body);
  if (typeof changes === "string") return res.status(400).json({ error: changes });

  const id = res.locals.user.id;
  try {
    const user = await updateProfile(id, changes);
    if (!user) return res.status(404).json({ error: "Account unavailable." });
    res.json(user);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      return res.status(409).json({ error: "Email already registered." });
    }
    throw error;
  }
}
