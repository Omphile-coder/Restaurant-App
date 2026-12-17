import { api } from "./api";
import type { Session } from "./account";

type Ticket = Pick<Session, "token" | "expiresAt">;
export type Vault = {
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
  clear: () => Promise<void>;
};
