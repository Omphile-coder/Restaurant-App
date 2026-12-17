import { useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { foodImageUrl, type Food } from "./menu";

type Props = { food: Food; large?: boolean };

export default function FoodImage({ food, large = false }: Props) {
  const uri = foodImageUrl(food.image);
  if (!uri) return null;
  return <Image source={{ uri }} accessibilityLabel={food.name} resizeMode="cover"
    style={[styles.frame, large && styles.large]} />;
}

const styles = StyleSheet.create({
  frame: { width: "100%", aspectRatio: 318 / 160, borderRadius: 12, overflow: "hidden",
    backgroundColor: "#F8F0DD", alignItems: "center", justifyContent: "center" },
  large: { aspectRatio: 342 / 258, borderRadius: 18 },
  label: { color: "#666A78", fontFamily: "Karla" },
});
