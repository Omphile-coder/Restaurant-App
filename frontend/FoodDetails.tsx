import CustomiseFood from "./CustomiseFood";
import FoodImage from "./FoodImage";
import { styles } from "./theme";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { Routes } from "./App";
import { getFood, type Food } from "./menu";

type Props = NativeStackScreenProps<Routes, "FoodDetails">;
type Result = Food | "loading" | "missing" | "error";

export default function FoodDetails({ route, navigation }: Props) {
  const backLabel = route.params.from === "Cart" ? "Back to cart" : route.params.from === "Discover" ? "Back to Discover" : "Back to menu";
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
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.brand}>Loaf &amp; Purr</Text>
          <Pressable accessibilityRole="button" onPress={() => navigation.goBack()}>
            <Text style={styles.retry}>{backLabel}</Text>
          </Pressable>
        </View>
        {result === "loading" && <ActivityIndicator color="#2348BF" accessibilityLabel="Loading food" />}
        {typeof result === "string" ? (
          result !== "loading" && (
            <View>
              <Text style={styles.body}>
                {result === "missing" ? "This dish is no longer available." : "We couldn't load this dish."}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => {
                if (result === "missing") navigation.goBack();
                else setAttempt(n => n + 1);
              }}>
                <Text style={styles.retry}>{result === "missing" ? backLabel : "Try again"}</Text>
              </Pressable>
            </View>
          )
        ) : (
          <View style={styles.intro}>
            <FoodImage food={result} large />
            <Text style={styles.kicker}>{result.category} &#183; Made fresh</Text>
            <Text accessibilityRole="header" style={styles.title}>{result.name}</Text>
            <Text style={styles.body}>{result.description}</Text>
            <CustomiseFood edit={route.params.edit} done={()=>navigation.popTo("Cart")} key={result.id} id={result.id} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
