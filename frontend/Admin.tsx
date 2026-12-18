import { useEffect, useState } from "react";
import { Image, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as Picker from "expo-image-picker";
import type { Routes } from "./App";
import { useAuth } from "./AuthContext";
import { Button, Field, send, useAction } from "./ShopUI";
import { rand } from "./customisation";
import { styles as s } from "./theme";
import { foodImageUrl, type Food } from "./menu";

type Point = { start: string; totalCents: number };
type Metrics = {
  orders: number;
  customers: number;
  revenueCents: number;
  daily: Point[];
  weekly: Point[];
  popularItems: { name: string; quantity: string }[];
};
type Summary = {
  id: number;
  name: string;
  surname: string;
  status: string;
  createdAt: string;
  totalCents: number;
};
type Receipt = {
  id: number;
  address: string;
  items: { name: string; quantity: number; choices: { name: string }[] }[];
};
const tabs = ["Overview"] as const;
const blank = { name: "", description: "", category: "", image: "", price: "", id: 0 };
const info = { name: "", address: "", phone: "", openingHours: "", fee: "0" };
const next: Record<string, string> = { placed: "preparing", preparing: "ready", ready: "delivered" };

function Chart({ points }: { points: Point[] }) {
  const max = Math.max(1, ...points.map((p) => p.totalCents));
  return (
    <View style={s.card}>
      {points.map((p) => (
        <View key={p.start} style={{ gap: 4 }}>
          <View style={s.header}>
            <Text style={s.detail}>{p.start}</Text>
            <Text style={s.body}>{rand(p.totalCents)}</Text>
          </View>
          <View style={{ backgroundColor: "#F8D4BF", borderRadius: 5 }}>
            <View
              style={{
                backgroundColor: "#2348BF",
                height: 8,
                borderRadius: 5,
                width: ((100 * p.totalCents) / max + "%") as `${number}%`,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function Admin({ navigation }: NativeStackScreenProps<Routes, "Admin">) {
  const { session } = useAuth();
  const token = session?.role === "admin" ? session.token : undefined;
  const { run, busy, notice, report } = useAction();
  const [tab, select] = useState<(typeof tabs)[number]>("Overview");
  const [metrics, setMetrics] = useState<Metrics>();
  const [weekly, toggle] = useState(false);
  async function load() {
    if (!token) return;
    if (tab === "Overview") setMetrics(await send("/admin/dashboard", token));
  }
  useEffect(() => {
    void run(load);
  }, [tab, token]);
  return (
    <SafeAreaView style={s.page}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <Text style={s.brand}>Loaf &amp; Purr</Text>
          <Button label="Profile" press={() => navigation.goBack()} />
        </View>
        {!token ? (
          <Text style={s.body}>Administrator access required.</Text>
        ) : (
          <>
            <Text style={s.kicker}>Restaurant admin</Text>
            <Text style={s.title}>{tab}</Text>
            <View style={s.filters}>
              {tabs.map((t) => (
                <Button
                  key={t}
                  disabled={busy}
                  label={t}
                  primary={tab === t}
                  press={() => (t === tab ? run(load) : select(t))}
                />
              ))}
            </View>
            {notice}
            {tab === "Overview" && metrics && (
              <>
                <View style={[s.card, { backgroundColor: "#F8D4BF" }]}>
                  <Text style={s.kicker}>Delivered sales</Text>
                  <Text style={s.sectionTitle}>{rand(metrics.revenueCents)}</Text>
                  <Text style={s.body}>
                    {metrics.orders} orders · {metrics.customers} customers
                  </Text>
                </View>
                <View style={s.header}>
                  <Text style={s.name}>{weekly ? "Weekly" : "Daily"} sales</Text>
                  <Button label={weekly ? "Show days" : "Show weeks"} press={() => toggle(!weekly)} />
                </View>
                <Chart points={weekly ? metrics.weekly : metrics.daily} />
                <Text style={s.name}>Customer favourites</Text>
                {metrics.popularItems.map((i, n) => (
                  <Text key={n} style={s.body}>
                    {i.name} · {i.quantity} sold
                  </Text>
                ))}
                {!metrics.popularItems.length && (
                  <Text style={s.detail}>Delivered items will appear here.</Text>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
