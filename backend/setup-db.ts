import { readFileSync } from "node:fs";
import { pool } from "./config/db";

async function setupDatabase() {
  try {
    const files = ["setup", "users", "options", "cart"];
    const sql = files.map(name => readFileSync(`database/${name}.sql`, "utf8"));
    await pool.query(sql.join("\n"));
    console.log("Menu, users, options and cart tables are ready.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Setup failed");
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

setupDatabase();
