import type { ProfileChanges } from "../utils/profileValidation";
import { pool } from "../config/db";

type Registration = {
  email: string;
  passwordHash: string;
  name: string;
  surname: string;
  contactNumber: string;
  address: string;
};

const profile = `id, email, name, surname, contact_number AS "contactNumber",
                 address, role`;

export async function createUser(user: Registration) {
  const result = await pool.query(
    `INSERT INTO users (email, password_hash, name, surname, contact_number, address)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (email) DO NOTHING
     RETURNING ${profile}`,
    [user.email, user.passwordHash, user.name, user.surname,
     user.contactNumber, user.address]
  );
  return result.rows[0];
}

export async function findCredentials(email: string) {
  const result = await pool.query<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE email = $1", [email]
  );
  return result.rows[0];
}

export async function findProfile(id: number) {
  const result = await pool.query(`SELECT ${profile} FROM users WHERE id = $1`, [id]);
  return result.rows[0];
}

export async function updateProfile(id: number, changes: ProfileChanges) {
  const result = await pool.query(
    `UPDATE users
     SET name = COALESCE($1, name),
         surname = COALESCE($2, surname),
         email = COALESCE($3, email),
         contact_number = COALESCE($4, contact_number),
         address = COALESCE($5, address)
     WHERE id = $6
     RETURNING ${profile}`,
    [changes.name, changes.surname, changes.email, changes.contactNumber,
     changes.address, id]
  );
  return result.rows[0];
}
