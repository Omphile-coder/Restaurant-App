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
const tabs = ["Overview", "Menu", "Restaurant", "Orders"] as const;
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
  const [restaurant, setRestaurant] = useState(info);
  const [foods, setFoods] = useState<Food[]>([]);
  const [dish, edit] = useState<typeof blank>();
  const [deleting, confirm] = useState(false);
  const [orders, setOrders] = useState<Summary[]>([]);
  const [receipt, show] = useState<Receipt>();
  async function load() {
    if (!token) return;
    if (tab === "Overview") setMetrics(await send("/admin/dashboard", token));
    if (tab === "Orders") {
      show(undefined);
      setOrders(await send("/admin/orders", token));
    }
    if (tab === "Menu") {
      edit(undefined);
      setFoods(await send("/menu", token));
    }
    if (tab === "Restaurant") {
      const data = await send("/admin/restaurant", token);
      setRestaurant(data ? { ...data, fee: String(data.deliveryCents / 100) } : info);
    }
  }
  useEffect(() => {
    void run(load);
  }, [tab, token]);
  async function saveRestaurant() {
    const { fee, ...fields } = restaurant;
    if (!/^\d+(\.\d{1,2})?$/.test(fee)) throw new Error("Enter a delivery fee in rand.");
    await send("/admin/restaurant", token, "PUT", {
      ...fields,
      deliveryCents: Math.round(Number(fee) * 100),
    });
    report("Restaurant details saved.");
  }
  async function upload() {
    if (!dish) return;
    const result = await Picker.launchImageLibraryAsync({ quality: 0.85 });
    if (result.canceled) return;
    const asset = result.assets[0];
    const file = asset.file ?? (await (await fetch(asset.uri)).blob());
    if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image under 5 MB.");
    const data = await send("/admin/photos", token, "POST", file);
    edit({ ...dish, image: data.image });
  }
  async function save(remove = false) {
    if (!dish) return;
    if (!remove && (!dish.price.trim() || !foodImageUrl(dish.image)))
      throw new Error("Add a price and photo.");
    await send(
      dish.id ? "/menu/" + dish.id : "/menu",
      token,
      remove ? "DELETE" : dish.id ? "PUT" : "POST",
      remove ? undefined : { ...dish, price: Number(dish.price) },
    );
    await load();
    report(remove ? "Dish removed." : "Dish saved.");
  }
  async function advance(id: number, status: string) {
    await send("/admin/orders/" + id + "/status", token, "PATCH", { status });
    setOrders((rows) => rows.map((row) => (row.id === id ? { ...row, status } : row)));
  }
  const photo = dish && foodImageUrl(dish.image);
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
            {tab === "Restaurant" && (
              <>
                {(["name", "address", "phone", "openingHours", "fee"] as const).map((k) => (
                  <Field
                    key={k}
                    label={k === "fee" ? "Delivery fee (R)" : k === "openingHours" ? "Opening hours" : k}
                    value={restaurant[k]}
                    change={(v) => setRestaurant({ ...restaurant, [k]: v })}
                  />
                ))}
                <Button primary label="Save restaurant" disabled={busy} press={() => run(saveRestaurant)} />
              </>
            )}
            {tab === "Menu" &&
              (dish ? (
                <>
                  <Text style={s.name}>{dish.id ? "Edit dish" : "New dish"}</Text>
                  {photo && (
                    <Image source={{ uri: photo }} style={{ width: "100%", height: 170, borderRadius: 14 }} />
                  )}
                  <Button label="Choose photo" disabled={busy} press={() => run(upload)} />
                  {(["name", "description", "price", "category"] as const).map((k) => (
                    <Field
                      key={k}
                      label={k === "price" ? "Price (R)" : k}
                      value={dish[k]}
                      change={(v) => edit({ ...dish, [k]: v })}
                    />
                  ))}
                  <View style={s.filters}>
                    {[...new Set(foods.map((i) => i.category))].map((category) => (
                      <Button key={category} label={category} press={() => edit({ ...dish, category })} />
                    ))}
                  </View>
                  <Button primary label="Save dish" disabled={busy} press={() => run(() => save())} />
                  {!!dish.id && (
                    <Button
                      disabled={busy}
                      label={deleting ? "Confirm delete" : "Delete dish"}
                      press={() => (deleting ? run(() => save(true)) : confirm(true))}
                    />
                  )}
                  <Button label="Cancel" disabled={busy} press={() => edit(undefined)} />
                </>
              ) : (
                <>
                  <Button primary label="Add dish" press={() => edit(blank)} />
                  {foods.map((i) => (
                    <View key={i.id} style={s.card}>
                      <Text style={s.name}>{i.name}</Text>
                      <Text style={s.body}>
                        {i.category} · R{i.price.toFixed(2)}
                      </Text>
                      <Button
                        label="Edit dish"
                        press={() => {
                          confirm(false);
                          edit({ ...i, price: String(i.price) });
                        }}
                      />
                    </View>
                  ))}
                </>
              ))}
            {tab === "Orders" && (
              <>
                {!busy && !orders.length && <Text style={s.body}>No orders yet.</Text>}
                {orders.map((o) => (
                  <View key={o.id} style={s.card}>
                    <Text style={s.kicker}>
                      #{o.id} · {o.status} · {new Date(o.createdAt).toLocaleDateString()}
                    </Text>
                    <Text style={s.name}>
                      {o.name} {o.surname} · {rand(o.totalCents)}
                    </Text>
                    {receipt?.id === o.id && (
                      <>
                        <Text style={s.body}>{receipt.address}</Text>
                        {receipt.items.map((i, n) => (
                          <Text key={n} style={s.body}>
                            {i.quantity} × {i.name} {i.choices.map((c) => c.name).join(", ")}
                          </Text>
                        ))}
                      </>
                    )}
                    <View style={s.filters}>
                      <Button
                        label="Details"
                        disabled={busy}
                        press={() => run(async () => show(await send("/admin/orders/" + o.id, token)))}
                      />
                      {next[o.status] && (
                        <Button
                          label={"Mark " + next[o.status]}
                          disabled={busy}
                          press={() => run(() => advance(o.id, next[o.status]))}
                        />
                      )}
                    </View>
                  </View>
                ))}
                {orders.length > 0 && orders.length % 50 === 0 && (
                  <Button
                    label="Older orders"
                    disabled={busy}
                    press={() =>
                      run(async () => {
                        const more = await send(
                          "/admin/orders?before=" + orders[orders.length - 1].id,
                          token,
                        );
                        if (!more.length) report("End of order history.");
                        setOrders([...orders, ...more]);
                      })
                    }
                  />
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
