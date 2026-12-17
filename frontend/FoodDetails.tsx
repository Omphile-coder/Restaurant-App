import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { Routes } from "./App";
import { getFood, type Food } from "./menu";

type Props = NativeStackScreenProps<Routes, "FoodDetails">;
type Result = Food | "loading" | "missing" | "error";

export default function FoodDetails({ route, navigation }: Props) {
  const { id } = route.params;
  const [result, setResult] = useState<Result>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    setResult("loading");
    getFood(id, request.signal).then(food => {
      if (!request.signal.aborted) setResult(food ?? "missing");
    }).catch(() => {
      if (!request.signal.aborted) setResult("error");
    });
    return () => request.abort();
  }, [id, attempt]);

  return (
    <SafeAreaView style={styles.page} edges={["left", "right", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        {result === "loading" && <ActivityIndicator color="#166246" accessibilityLabel="Loading food" />}
        {typeof result === "string" ? (
          result !== "loading" && (
            <View>
              <Text style={styles.description}>
                {result === "missing" ? "This dish is no longer available." : "We couldn't load this dish."}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => {
                if (result === "missing") navigation.goBack();
                else setAttempt(n => n + 1);
              }}>
                <Text style={styles.action}>{result === "missing" ? "Back to menu" : "Try again"}</Text>
              </Pressable>
            </View>
          )
        ) : (
          <View style={styles.card}>
            <Text style={styles.category}>{result.category}</Text>
            <Text accessibilityRole="header" style={styles.title}>{result.name}</Text>
            <Text style={styles.description}>{result.description}</Text>
            <Text style={styles.price}>R{result.price.toFixed(2)}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FAF7EF" },
  content: { padding: 22 },
  card: { backgroundColor: "white", borderRadius: 18, padding: 22 },
  category: { color: "#166246", textTransform: "uppercase", letterSpacing: 2 },
  title: { fontSize: 30, fontWeight: "800", color: "#19362C", marginVertical: 12 },
  description: { fontSize: 17, lineHeight: 26, color: "#515D56" },
  price: { marginTop: 20, fontSize: 24, color: "#166246", fontWeight: "700" },
  action: { paddingVertical: 16, color: "#166246", fontWeight: "700" },
});
