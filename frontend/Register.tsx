import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { Routes } from "./App";
import { cards, emptyForm, submitAccount, validate, type Form, type Session } from "./account";
import { BottomTabs } from "./Discover";
import { styles } from "./theme";

type Props = NativeStackScreenProps<Routes, "Register"> & {
  session: Session | null;
  setSession: (value: Session | null) => void;
};

const fields = [
  ["name", "First name", "Your first name"],
  ["surname", "Surname", "Your surname"],
  ["email", "Email", "you@example.com"],
  ["password", "Password", "At least 15 characters"],
  ["contactNumber", "Contact number", "Phone number"],
  ["address", "Delivery address", "Street, suburb, city"],
] as const;

export default function Register({ navigation, session, setSession }: Props) {
  const [form, setForm] = useState<Form>(emptyForm);
  const [registering, setRegistering] = useState(true);
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function switchMode(create: boolean, notice = "") {
    setRegistering(create);
    setForm({ ...emptyForm, email: form.email.trim() });
    setVisible(false);
    setMessage(notice);
  }

  async function submit() {
    if (request.current) return;
    const problem = validate(form, registering);
    if (problem) return setMessage(problem);
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setMessage("");
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const result = await submitAccount(form, registering, controller.signal);
      if (result) {
        setForm(emptyForm);
        setVisible(false);
        setSession(result);
      } else {
        switchMode(false, "Account created. Sign in to continue.");
      }
    } catch (error) {
      if (controller.signal.aborted) setMessage("Request timed out. Check your connection and try signing in.");
      else if (error instanceof TypeError) setMessage("Cannot reach the server. Check your connection.");
      else setMessage(error instanceof Error ? error.message : "Please try again.");
    } finally {
      clearTimeout(timeout);
      request.current = null;
      setBusy(false);
    }
  }

  const title = session ? "My account" : registering ? "Create account" : "Sign in";
  return (
    <SafeAreaView style={styles.page}>
      <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.brand}>Loaf &amp; Purr</Text>
            <Text style={styles.kicker}>{title}</Text>
          </View>
          {session ? (
            <View style={styles.copy}>
              <Text style={styles.title}>My account</Text>
              <Text style={styles.body}>{session.email}</Text>
              <Pressable accessibilityRole="button" onPress={() => setSession(null)}>
                <Text style={styles.retry}>Sign out</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.copy}>
                <Text style={styles.kicker}>{registering ? "Join the table" : "Your account"}</Text>
                <Text accessibilityRole="header" style={styles.headline}>{registering ? "Make yourself at home" : "Welcome back"}</Text>
                <Text style={styles.body}>{registering ? "Create an account to check out and keep track of your orders." : "Sign in to save your details and place your order."}</Text>
              </View>
              {fields.map(([key, label, hint]) => {
                const password = key === "password";
                if (!registering && !password && key !== "email") return null;
                return (
                  <View key={key} style={s.field}>
                    <Text style={styles.chipText}>{label}</Text>
                    <View style={s.inputRow}>
                      <TextInput accessibilityLabel={label} value={form[key]} editable={!busy}
                        placeholder={password && !registering ? "Enter password" : hint} placeholderTextColor="#666A78"
                        style={[styles.body, s.input]} secureTextEntry={password && !visible}
                        autoCapitalize={password || key === "email" ? "none" : "words"} autoCorrect={false}
                        autoComplete={password ? (registering ? "new-password" : "current-password") : key === "email" ? "email" : "off"}
                        keyboardType={key === "email" ? "email-address" : key === "contactNumber" ? "phone-pad" : "default"}
                        onChangeText={value => { setForm(old => ({ ...old, [key]: value })); setMessage(""); }} />
                      {password && (
                        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setVisible(v => !v)}>
                          <Text style={styles.action}>{visible ? "Hide" : "Show"}</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })}
              {registering && (
                <View style={styles.copy}>
                  <Text style={styles.chipText}>Test card</Text>
                  <View style={styles.filters}>
                    {(Object.keys(cards) as Form["testCard"][]).map(id => {
                      const selected = form.testCard === id;
                      return (
                        <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: selected }} disabled={busy}
                          style={[styles.chip, selected && styles.selected]} onPress={() => setForm(old => ({ ...old, testCard: id }))}>
                          <Text style={[styles.chipText, selected && styles.activeText]}>{cards[id]}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.detail}>Demo cards only. No real payment details are needed.</Text>
                </View>
              )}
              {!!message && <Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
              <Pressable accessibilityRole="button" disabled={busy} onPress={submit} style={s.primary}>
                <Text style={s.buttonText}>{busy ? "Please wait..." : title}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => switchMode(!registering)}>
                <Text style={styles.retry}>{registering ? "Already registered? SIGN IN" : "New here? CREATE AN ACCOUNT"} &#8594;</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomTabs current="Profile" select={tab => {
        if (tab === "Discover") navigation.popTo("Discover");
        if (tab === "Menu") navigation.popTo("Menu");
      }} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  field: { gap: 6 },
  inputRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, backgroundColor: "#FFF9ED",
    borderWidth: 1, borderColor: "#1D2436", borderRadius: 7 },
  input: { flex: 1, minHeight: 44, fontSize: 13 },
  primary: { alignSelf: "flex-start", backgroundColor: "#B63C2B", minHeight: 48, justifyContent: "center",
    borderRadius: 6, borderWidth: 1.5, borderColor: "#1D2436", paddingHorizontal: 18 },
  buttonText: { fontFamily: "KarlaBold", fontSize: 14, color: "#FFF9ED" },
});
