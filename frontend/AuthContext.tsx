import { claimGuest } from "./cartApi";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import type { Session } from "./account";
import { remember, restore, verify } from "./session";
import { vault } from "./vault";

type Status = "checking" | "ready" | "offline" | "clearFailed";
type Auth = {
  session: Session | null;
  status: Status;
  signIn: (candidate: Session, signal: AbortSignal) => Promise<void>;
  signOut: () => Promise<void>;
  updateEmail: (token: string, email: string) => void;
  retry: () => void;
};

const Context = createContext<Auth | null>(null);
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error("useAuth requires AuthProvider");
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<Status>("checking");
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    restore(vault, controller.signal).then(saved => {
      if (!active) return;
      setSession(saved);
      setStatus("ready");
    }).catch(() => {
      if (active) setStatus("offline");
    }).finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  async function signIn(candidate: Session, signal: AbortSignal) {
    const verified = await verify(candidate, signal);
    if (!verified) throw new Error("Session expired. Please sign in again.");
    if (signal.aborted) return;
    await claimGuest(verified.token, signal);
    if (signal.aborted) return;
    try {
      await remember(vault, verified);
    } catch {
      throw new Error("Could not save your session. Please try again.");
    }
    if (signal.aborted || verified.expiresAt <= Date.now()) {
      await signOut();
      return;
    }
    setSession(verified);
  }

  async function signOut() {
    if (pending.current) return;
    pending.current = true;
    setSession(null);
    setStatus("checking");
    try {
      await vault.clear();
      setStatus("ready");
    } catch {
      setStatus("clearFailed");
    } finally {
      pending.current = false;
    }
  }

  useEffect(() => {
    if (!session) return;
    const remaining = Math.max(0, session.expiresAt - Date.now());
    const timer = setTimeout(signOut, remaining);
    const listener = AppState.addEventListener("change", state => {
      if (state === "active" && Date.now() >= session.expiresAt) void signOut();
    });
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, [session]);

  function updateEmail(token: string, email: string) {
    setSession(old => old && old.token === token && old.email !== email ? { ...old, email } : old);
  }

  function retry() {
    setStatus("checking");
    setAttempt(n => n + 1);
  }
  return (
    <Context.Provider value={{ session, status, signIn, signOut, updateEmail, retry }}>
      {children}
    </Context.Provider>
  );
}
