import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator, type NativeStackScreenProps } from "@react-navigation/native-stack";
import FoodDetails from "./FoodDetails";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getMenu, groupMenu, type Food } from "./menu";

export type Routes = {
  Menu: undefined;
  FoodDetails: { id: number };
};

const Stack = createNativeStackNavigator<Routes>();

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator initialRouteName="Menu">
          <Stack.Screen name="Menu" component={MenuScreen} options={{ headerShown: false }} />
          <Stack.Screen name="FoodDetails" component={FoodDetails} options={{ title: "Food details" }} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

function MenuScreen({ navigation }: NativeStackScreenProps<Routes, "Menu">) {
  const [foods, setFoods] = useState<Food[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    setState("loading");
    getMenu(request.signal).then(items => {
      if (request.signal.aborted) return;
      setFoods(items);
      setState("ready");
    }).catch(() => {
      if (!request.signal.aborted) setState("error");
    });
    return () => request.abort();
  }, [attempt]);

  return (
    <SafeAreaView style={styles.page}>
      <Text style={styles.kicker}>TODAY'S MENU</Text>
      <Text style={styles.title}>What's cooking?</Text>
      {state === "loading" && <ActivityIndicator color="#166246" /> }
      {state === "error" && (
        <View>
          <Text>We couldn't load the menu. Check your connection.</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt(n => n + 1)}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      )}
      {state === "ready" && (
        <SectionList
          sections={groupMenu(foods)}
          keyExtractor={item => String(item.id)}
          ListEmptyComponent={<Text>No dishes available today.</Text>}
          renderSectionHeader={({ section }) => <Text style={styles.category}>{section.title}</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.detail}>{item.description}</Text>
              <Text style={styles.price}>R{item.price.toFixed(2)}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"View " + item.name}
                onPress={() => navigation.navigate("FoodDetails", { id: item.id })}
              >
                <Text style={styles.action}>View item</Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FAF7EF", paddingHorizontal: 22 },
  kicker: { marginTop: 24, color: "#166246", fontWeight: "700", letterSpacing: 2 },
  title: { fontSize: 32, fontWeight: "800", color: "#19362C", marginVertical: 12 },
  category: { fontSize: 21, fontWeight: "700", paddingVertical: 12, backgroundColor: "#FAF7EF" },
  card: { padding: 18, marginBottom: 10, borderRadius: 16, backgroundColor: "white" },
  name: { fontWeight: "700", fontSize: 18 },
  detail: { color: "#515D56", marginVertical: 6 },
  price: { color: "#166246", fontSize: 16, fontWeight: "700" },
  action: { marginTop: 12, padding: 14, textAlign: "center", backgroundColor: "#166246", color: "white", borderRadius: 10, fontWeight: "700" },
  retry: { paddingVertical: 16, color: "#166246", fontWeight: "700" },
});
