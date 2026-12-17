import jwt from "jsonwebtoken";

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error("Set a strong JWT_SECRET in backend/.env");
const key = secret;
const claims = { issuer: "restaurant-api", audience: "restaurant-app" };

export function issueToken(id: number) {
  return jwt.sign({}, key, { ...claims, subject: String(id), algorithm: "HS256", expiresIn: "15m" });
}

export function readToken(token: string) {
  const payload = jwt.verify(token, key, { ...claims, algorithms: ["HS256"] });
  if (typeof payload === "string" || !payload.sub || !payload.exp) throw new Error("Invalid token");
  const id = Number(payload.sub);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new Error("Invalid subject");
  return id;
}
