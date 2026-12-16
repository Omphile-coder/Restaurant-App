import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Set DATABASE_URL in backend/.env before connecting to Neon.");
}

export const pool = new Pool({
  connectionString,
  connectionTimeoutMillis: 10000,
});
