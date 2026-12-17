import { readFileSync } from "node:fs";
import { pool } from "./config/db";

async function setupDatabase() {
  try {
    const sql = readFileSync("database/setup.sql", "utf8");
    // Send the whole file as one transaction.
    await pool.query(sql + "\n" + readFileSync("database/users.sql", "utf8") + "\n" + readFileSync("database/options.sql", "utf8"));
    console.log("Menu tables, sample data and users table are ready.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Setup failed");
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

setupDatabase();
