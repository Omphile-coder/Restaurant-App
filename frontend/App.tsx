import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, SectionList, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getMenu, groupMenu, type Food } from "./menu";

export default function App() {
  const [foods, setFoods] = useState<Food[]>([]);
  useEffect(() => {
    const request = new AbortController();
    getMenu(request.signal).then(setFoods).catch(console.warn);
    return () => request.abort();
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView>
        <Text>TODAY'S MENU</Text>
        <Text>What's cooking?</Text>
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
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
