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
