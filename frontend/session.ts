import { api } from "./api";
import type { Session } from "./account";

type Ticket = Pick<Session, "token" | "expiresAt">;
export type Vault = {
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
  clear: () => Promise<void>;
};

export async function verify(ticket: Ticket, signal: AbortSignal): Promise<Session | null> {
  const { token, expiresAt } = ticket;
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  if (typeof token !== "string" || !token) return null;
  const response = await fetch(api + "/auth/me", {
    headers: { Authorization: "Bearer " + token },
    signal,
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Cannot check your account right now.");
  const profile = await response.json();
  if (typeof profile?.email !== "string" || !profile.email) throw new Error("Invalid profile response.");
  if (expiresAt <= Date.now()) return null;
  return { ...(profile.role === "admin" ? {role:"admin"} : {}), email: profile.email, token, expiresAt };
}

export async function restore(vault: Vault, signal: AbortSignal) {
  const raw = await vault.read();
  if (raw === null) return null;
  let ticket: Ticket | null;
  try {
    ticket = JSON.parse(raw);
  } catch {
    ticket = null;
  }
  const session = ticket && await verify(ticket, signal);
  if (!session && !signal.aborted) await vault.clear();
  return session || null;
}

export async function remember(vault: Vault, ticket: Ticket) {
  const { token, expiresAt } = ticket;
  await vault.write(JSON.stringify({ token, expiresAt }));
}
