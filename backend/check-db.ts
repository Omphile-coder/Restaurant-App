import { pool } from "./config/db";

async function checkDatabase() {
  try {
    const result = await pool.query("SELECT 1 AS connected");
    console.log("PostgreSQL responded:", result.rows[0]);
  } catch {
    console.error("Connection failed. Check DATABASE_URL and your network.");
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

checkDatabase();
