import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { cards } from "./account";
import { useAuth } from "./AuthContext";
import { changes, fields, request, SessionEnded, type Order, type Profile } from "./profileApi";
import { styles } from "./theme";
import { formStyles as form } from "./formStyles";

function useCustomerData<T>(path: "/auth/me" | "/orders", token: string) {
  const { signOut } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    setFailed(false);
    request<T>(path, token, controller.signal).then(result => {
      if (active) setData(result);
    }).catch(error => {
      if (!active) return;
      if (error instanceof SessionEnded) void signOut();
      else setFailed(true);
    }).finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, token, attempt]);
  return { data, setData, failed, retry: () => setAttempt(n => n + 1) };
}

export default function CustomerProfile({ token }: { token: string }) {
  const { signOut, updateEmail } = useAuth();
  const { data: saved, setData, failed, retry } = useCustomerData<Profile>("/auth/me", token);
  const [edits, setEdits] = useState<Partial<Profile>>({});
  const draft = saved && { ...saved, ...edits };
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const saving = useRef<AbortController | null>(null);
  useEffect(() => () => saving.current?.abort(), []);

  function edit<K extends keyof Profile>(key: K, value: Profile[K]) {
    setEdits(old => ({ ...old, [key]: value }));
    setMessage("");
  }

  async function save() {
    if (!saved || !draft || saving.current) return;
    const controller = new AbortController();
    saving.current = controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const patch = changes(saved, draft);
      if (!Object.keys(patch).length) {
        setEdits({});
        return setMessage("No changes to save.");
      }
      setBusy(true);
      setMessage("");
      const updated = await request<Profile>("/auth/me", token, controller.signal, patch);
      if (controller.signal.aborted) return;
      setData(updated);
      setEdits({});
      updateEmail(token, updated.email);
      setMessage("Profile updated.");
    } catch (error) {
      if (error instanceof SessionEnded) return void signOut();
      if (controller.signal.aborted) setMessage("Save timed out. Reopen Profile to check your details.");
      else if (error instanceof TypeError) setMessage("Check your connection and try again.");
      else setMessage(error instanceof Error ? error.message : "Could not save changes.");
    } finally {
      clearTimeout(timer);
      saving.current = null;
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.brand}>Loaf &amp; Purr</Text>
          <Text style={styles.action}>SIGNED IN</Text>
        </View>
        <View style={styles.copy}>
          <Text style={styles.kicker}>Account details</Text>
          <Text accessibilityRole="header" style={styles.headline}>Your corner</Text>
          <Text style={styles.detail}>Only registered users can access this screen.</Text>
        </View>
        {draft ? (
          <>
            <View style={s.fields}>
              {fields.map(([key, label]) => (
                <View key={key} style={form.field}>
                  <Text style={styles.chipText}>{label}</Text>
                  <View style={form.inputRow}>
                    <TextInput accessibilityLabel={label} value={draft[key]} editable={!busy}
                      style={[styles.body, form.input]} autoCorrect={false}
                      autoCapitalize={key === "email" ? "none" : "words"}
                      keyboardType={key === "email" ? "email-address" : key === "contactNumber" ? "phone-pad" : "default"}
                      onChangeText={value => edit(key, value)} />
                  </View>
                </View>
              ))}
              <View style={form.field}>
                <Text style={styles.chipText}>Card details</Text>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: choosing }} disabled={busy}
                  style={[form.inputRow, s.cardChoice]} onPress={() => setChoosing(v => !v)}>
                  <Text style={styles.body}>{cards[draft.testCard]} &#183; CHANGE</Text>
                </Pressable>
                {choosing && <View style={styles.filters}>
                  {(Object.keys(cards) as Profile["testCard"][]).map(id => (
                    <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: draft.testCard === id }}
                      style={styles.chip} disabled={busy} onPress={() => { edit("testCard", id); setChoosing(false); }}>
                      <Text style={styles.chipText}>{cards[id]}</Text>
                    </Pressable>
                  ))}
                </View>}
              </View>
            </View>
            <Pressable accessibilityRole="button" disabled={busy} onPress={save} style={form.primary}>
              <Text style={form.buttonText}>{busy ? "Saving..." : "Save changes"}</Text>
            </Pressable>
          </>
        ) : failed ? (
          <Pressable accessibilityRole="button" onPress={retry}>
            <Text style={styles.retry}>Could not load your profile. Try again</Text>
          </Pressable>
        ) : <ActivityIndicator accessibilityLabel="Loading profile" color="#2348BF" />}
        {!!message && <Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
        {draft && <PastOrders token={token} />}
        <Pressable accessibilityRole="button" onPress={signOut}>
          <Text style={styles.retry}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function rand(cents: number) {
  return "R" + (cents / 100).toFixed(2);
}

function PastOrders({ token }: { token: string }) {
  const { data: orders, failed, retry } = useCustomerData<Order[]>("/orders", token);
  const [expanded, setExpanded] = useState<number | null>(null);
  return (
    <View style={s.history}>
      <Text style={s.heading}>Past orders</Text>
      {failed ? (
        <Pressable accessibilityRole="button" onPress={retry}>
          <Text style={styles.retry}>Could not load orders. Try again</Text>
        </Pressable>
      ) : !orders ? <ActivityIndicator accessibilityLabel="Loading orders" /> :
        !orders.length ? <Text style={styles.detail}>No orders yet.</Text> :
        orders.map(order => {
          const open = expanded === order.id;
          const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
          return (
            <Pressable key={order.id} style={[styles.card, s.order]} accessibilityRole="button"
              accessibilityState={{ expanded: open }} onPress={() => setExpanded(open ? null : order.id)}>
              <View style={styles.header}>
                <Text style={s.number}>Order #LP-{order.id}</Text>
                <Text style={styles.kicker}>{open ? "Hide" : "View \u2192"}</Text>
              </View>
              <Text style={styles.detail}>{count} {count === 1 ? "item" : "items"} &#183; {rand(order.totalCents)} &#183; {order.status}</Text>
              {open && <>
                <Text style={styles.detail}>{new Date(order.createdAt).toLocaleDateString("en-ZA")}</Text>
                {order.items.map((item, index) => (
                  <Text key={index} style={styles.body}>{item.quantity} x {item.name} &#183; {rand(item.totalCents)}</Text>
                ))}
              </>}
            </Pressable>
          );
        })}
    </View>
  );
}

const s = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingVertical: 23, gap: 19 },
  fields: { gap: 13 },
  cardChoice: { minHeight: 46 },
  history: { gap: 11 },
  heading: { fontFamily: "Cormorant", fontSize: 31, color: "#1D2436" },
  order: { paddingHorizontal: 18, paddingVertical: 16, gap: 9, borderRadius: 15 },
  number: { fontFamily: "Cormorant", fontSize: 19, color: "#1D2436" },
});
