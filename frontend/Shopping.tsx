import { useCallback, useEffect, useState } from "react";
import { Platform, Image, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { Routes } from "./App";
import { useAuth } from "./AuthContext";
import { BottomTabs } from "./Discover";
import { styles as s } from "./theme";
import { rand } from "./customisation";
import { foodImageUrl } from "./menu";
import { Button, Field, send, useAction } from "./ShopUI";

type Line = {
  lineId: number;
  itemId: number;
  image: string;
  quantity: number;
  name: string;
  choices: { id: number; name: string }[];
  totalCents: number;
};
type Basket = { items: Line[]; totalCents: number };
type Review = Basket & { address: string; checkoutKey: string; deliveryCents: number; subtotalCents: number };
type Payment = { callback?: string; reference: string; url: string; address?: string; amount?: number };

export function Cart({ navigation }: NativeStackScreenProps<Routes, "Cart">) {
  const { session, status } = useAuth();
  const token = session?.token;
  const [basket, setBasket] = useState<Basket>();
  const [removeAll, confirm] = useState(false);
  const [stale, setStale] = useState<number>();
  const { run, notice, busy } = useAction();
  async function refresh() {
    setStale(undefined);
    try {
      setBasket(await send("/cart", token));
    } catch (e) {
      setBasket(undefined);
      setStale((e as { lineId?: number }).lineId);
      throw e;
    }
  }
  useFocusEffect(
    useCallback(() => {
      setBasket(undefined);
      confirm(false);
      if (status === "ready") void run(refresh);
    }, [token, status]),
  );
  return (
    <SafeAreaView style={s.page}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.brand}>Loaf &amp; Purr</Text>
        <Text style={s.kicker}>
          Your selection · {basket?.items.reduce((n, i) => n + i.quantity, 0) ?? 0} items
        </Text>
        <Text style={s.title}>Your cart</Text>
        {notice}
        {!busy && !basket && <Button label="Refresh cart" press={() => run(refresh)} />}
        {basket?.items.map((i) => {
          const uri = foodImageUrl(i.image);
          return (
            <View key={i.lineId} style={s.card}>
              <View style={s.header}>
                {uri && <Image source={{ uri }} style={{ width: 72, height: 72, borderRadius: 12 }} />}
                <View style={{ flex: 1, paddingHorizontal: 10 }}>
                  <Text style={s.name}>{i.name}</Text>
                  <Text style={s.detail}>{i.choices.map((c) => c.name).join(" · ")}</Text>
                </View>
                <Text style={s.price}>{rand(i.totalCents)}</Text>
              </View>
            </View>
          );
        })}
        {basket &&
          (basket.items.length ? (
            <>
              <View style={s.header}>
                <Text style={s.name}>Subtotal</Text>
                <Text style={s.name}>{rand(basket.totalCents)}</Text>
              </View>
              <Text style={s.detail}>Delivery is calculated at checkout.</Text>
            </>
          ) : (
            <>
              <Text style={s.body}>Your cart is empty.</Text>
              <Button primary label="Browse the menu" press={() => navigation.navigate("Menu")} />
            </>
          ))}
      </ScrollView>
      <BottomTabs
        current="Cart"
        select={(tab) => {
          if (tab === "Profile") navigation.navigate("Register");
          if (tab === "Menu") navigation.popTo("Menu");
          if (tab === "Discover") navigation.popTo("Discover");
        }}
      />
    </SafeAreaView>
  );
}

