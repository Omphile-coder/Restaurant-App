import { useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { foodImageUrl, type Food } from "./menu";

type Props = { food: Food; large?: boolean };

export default function FoodImage({ food, large = false }: Props) {
  const uri = foodImageUrl(food.image);
  return <Photo key={uri} uri={uri} name={food.name} large={large} />;
}

function Photo({ uri, name, large }: { uri: string | null; name: string; large: boolean }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <View style={[styles.frame, large && styles.large]}>
      {!uri || state === "failed" ? (
        <Text style={styles.label}>Photo unavailable</Text>
      ) : (
        <>
          {state === "loading" && <ActivityIndicator color="#2348BF" />}
          <Image
            source={{ uri }}
            accessibilityLabel={name}
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
            onLoad={() => setState("ready")}
            onError={() => setState("failed")}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: "100%", aspectRatio: 318 / 160, borderRadius: 12, overflow: "hidden",
    backgroundColor: "#F8F0DD", alignItems: "center", justifyContent: "center" },
  large: { aspectRatio: 342 / 258, borderRadius: 18 },
  label: { color: "#666A78", fontFamily: "Karla" },
});
