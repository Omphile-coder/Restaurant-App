import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { api } from "./api";
import { guestVault } from "./vault";
import { styles as s } from "./theme";
import { formStyles as f } from "./formStyles";

export async function send(path: string, token?: string, method = "GET", body?: object) {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = "Bearer " + token;
  else {
    const guest = await guestVault.read();
    if (!guest && path === "/cart" && method === "GET") return { items: [], totalCents: 0 };
    if (!guest) throw new Error("Sign in to continue.");
    headers["X-Cart-Token"] = guest;
  }
  const photo = body instanceof Blob;
  if (body) headers["Content-Type"] = photo ? "application/octet-stream" : "application/json";
  const response = await fetch(api + path, { method, headers, body: photo ? body : JSON.stringify(body) });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw Object.assign(new Error(data?.error || "Request failed. Try again."), { lineId: data?.lineId });
  return data;
}

export function useAction() {
  const [message, report] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    report("");
    try {
      await fn();
    } catch (e) {
      report(e instanceof Error ? e.message : "Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    run,
    busy,
    report,
    notice: busy ? (
      <Text style={s.kicker}>Please wait…</Text>
    ) : message ? (
      <Text accessibilityRole="alert" style={s.retry}>
        {message}
      </Text>
    ) : null,
  };
}

export function Button({
  label,
  press,
  primary = false,
  disabled = false,
}: {
  label: string;
  press: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={press}
      style={[primary ? f.primary : s.chip, disabled && { opacity: 0.5 }]}
    >
      <Text style={primary ? f.buttonText : s.chipText}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
}) {
  return (
    <View style={f.field}>
      <Text style={s.kicker}>{label}</Text>
      <View style={f.inputRow}>
        <TextInput style={[s.body, f.input]} accessibilityLabel={label} value={value} onChangeText={change} />
      </View>
    </View>
  );
}
