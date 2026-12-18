import { Cart, Checkout } from "./Shopping";
import Admin from "./Admin";
import { AuthProvider } from "./AuthContext";
import ProfileGate from "./ProfileGate";
import { BottomTabs, Discover } from "./Discover";
import FoodImage from "./FoodImage";
import { styles } from "./theme";
import { useFonts } from "expo-font";
import { CormorantGaramond_600SemiBold } from "@expo-google-fonts/cormorant-garamond/600SemiBold";
import { Karla_400Regular } from "@expo-google-fonts/karla/400Regular";
import { Karla_700Bold } from "@expo-google-fonts/karla/700Bold";
import { NavigationContainer, useFocusEffect } from "@react-navigation/native";
import { createNativeStackNavigator, type NativeStackScreenProps } from "@react-navigation/native-stack";
import FoodDetails from "./FoodDetails";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, FlatList, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getMenu, type Food } from "./menu";

export type Routes = {
  Cart: undefined;
  Checkout: undefined;
  Admin: undefined;
  Register: undefined;
  Discover: undefined;
  Menu: undefined;
  FoodDetails: { id: number; from: "Discover" | "Menu" | "Cart"; edit?: {lineId:number; quantity:number; optionIds:number[]} };
};

const Stack = createNativeStackNavigator<Routes>();

export default function App() {
  const [loaded, error] = useFonts({ Cormorant: CormorantGaramond_600SemiBold, Karla: Karla_400Regular, KarlaBold: Karla_700Bold });
  if (!loaded && !error) return <ActivityIndicator color="#2348BF" />;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer>
          <Stack.Navigator initialRouteName="Discover" screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Discover" component={BrowseScreen} />
            <Stack.Screen name="Menu" component={BrowseScreen} />
            <Stack.Screen name="Cart" component={Cart} />
            <Stack.Screen name="Checkout" component={Checkout} />
            <Stack.Screen name="Admin" component={Admin} />
            <Stack.Screen name="Register" component={ProfileGate} />
            <Stack.Screen name="FoodDetails" component={FoodDetails} />
          </Stack.Navigator>
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

export function BrowseScreen({ route, navigation }: NativeStackScreenProps<Routes, "Discover" | "Menu">) {
  const discovering = route.name === "Discover";
  function selectTab(tab: "Discover" | "Menu" | "Profile" | "Cart") {
    if (tab === "Cart") return navigation.navigate("Cart");
    if (tab === "Profile") return navigation.navigate("Register");
    if (tab === "Menu") navigation.navigate("Menu");
    else navigation.popTo("Discover");
  }
  const [foods, setFoods] = useState<Food[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  const [category, setCategory] = useState<string | null>(null);
  const categories = [null, ...new Set(foods.map(food => food.category))];
  const visible = foods.filter(food => category === null || food.category === category);

  const dishes = discovering ? visible.slice(0, 2) : visible;

  const filters = (
    <View style={styles.filters}>
      {categories.map(value => {
        const active = category === value;
        return (
          <Pressable key={JSON.stringify(value)} accessibilityRole="button" accessibilityState={{ selected: active }}
            onPress={() => setCategory(value)} style={[styles.chip, active && styles.selected]}>
            <Text style={[styles.chipText, active && styles.activeText]}>{value ?? "All"}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  useFocusEffect(useCallback(() => {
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
  }, [attempt]));

  return (
    <SafeAreaView style={styles.page}>
      <FlatList
        contentContainerStyle={styles.content}
        data={dishes}
        keyExtractor={item => String(item.id)}
        ListHeaderComponent={
          discovering ? (
            <Discover openMenu={() => selectTab("Menu")}>{filters}</Discover>
          ) : (
            <View style={styles.intro}>
              <Text style={styles.brand}>Loaf &amp; Purr</Text>
              <Text style={styles.kicker}>Hand-written daily</Text>
              <Text style={styles.title}>The menu</Text>
              <Text style={styles.body}>Browse freely. Sign in when you're ready to place an order.</Text>
              {filters}
            </View>
          )
        }
        ListEmptyComponent={state === "loading" ? <ActivityIndicator color="#2348BF" /> :
          state === "error" ? (
            <Pressable accessibilityRole="button" onPress={() => setAttempt(n => n + 1)}>
              <Text style={styles.retry}>Could not load the menu. Try again</Text>
            </Pressable>
          ) : <Text style={styles.body}>No dishes available today.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.card} accessibilityRole="button"
            onPress={() => navigation.navigate("FoodDetails", { id: item.id, from: route.name })}>
            <FoodImage food={item} />
            <View style={styles.line}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.price}>R{item.price.toFixed(2)}</Text>
            </View>
            <Text style={styles.detail}>{item.description}</Text>
            <Text style={styles.action}>VIEW ITEM &#8594;</Text>
          </Pressable>
        )}
      />
      <BottomTabs current={route.name} select={selectTab} />
    </SafeAreaView>
  );
}
