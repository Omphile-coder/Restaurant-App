import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, SectionList, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getMenu, groupMenu, type Food } from "./menu";

export default function App() {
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
    <SafeAreaProvider>
      <SafeAreaView>
        <Text>TODAY'S MENU</Text>
        <Text>What's cooking?</Text>
        {state === "loading" && <ActivityIndicator color="#166246" /> }
        {state === "error" && (
          <View>
            <Text>We couldn't load the menu. Check your connection.</Text>
            <Pressable accessibilityRole="button" onPress={() => setAttempt(n => n + 1)}>
              <Text>Try again</Text>
            </Pressable>
          </View>
        )}
        {state === "ready" && (
          <SectionList
            sections={groupMenu(foods)}
            keyExtractor={item => String(item.id)}
            ListEmptyComponent={<Text>No dishes available today.</Text>}
            renderSectionHeader={({ section }) => <Text>{section.title}</Text>}
            renderItem={({ item }) => (
              <View>
                <Text>{item.name}</Text>
                <Text>{item.description}</Text>
                <Text>R{item.price.toFixed(2)}</Text>
              </View>
            )}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
