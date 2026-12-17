import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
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
    <SafeAreaView edges={["left", "right", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        {result === "loading" && <ActivityIndicator color="#166246" accessibilityLabel="Loading food" />}
        {typeof result === "string" ? (
          result !== "loading" && (
            <View>
              <Text>
                {result === "missing" ? "This dish is no longer available." : "We couldn't load this dish."}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => {
                if (result === "missing") navigation.goBack();
                else setAttempt(n => n + 1);
              }}>
                <Text>{result === "missing" ? "Back to menu" : "Try again"}</Text>
              </Pressable>
            </View>
          )
        ) : (
          <View>
            <Text>{result.category}</Text>
            <Text accessibilityRole="header">{result.name}</Text>
            <Text>{result.description}</Text>
            <Text>R{result.price.toFixed(2)}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
