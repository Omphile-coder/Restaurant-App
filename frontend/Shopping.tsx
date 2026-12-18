import { useCallback, useEffect, useState } from "react";
import { Platform, Image, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { PaystackSheet } from "./PaystackSheet";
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
  const [pending, setPending] = useState(false);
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
    if (token) {
      const latest = await send("/payments/latest", token);
      setPending(!!latest && !latest.orderId);
    }
  }
  useFocusEffect(
    useCallback(() => {
      setBasket(undefined);
      confirm(false);
      if (status === "ready") void run(refresh);
    }, [token, status]),
  );
  function change(id?: number, quantity?: number) {
    void run(async () => {
      confirm(false);
      await send(
        "/cart" + (id ? "/items/" + id : ""),
        token,
        quantity ? "PATCH" : "DELETE",
        quantity ? { quantity } : undefined,
      );
      await refresh();
    });
  }
  return (
    <SafeAreaView style={s.page}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.brand}>Loaf &amp; Purr</Text>
        <Text style={s.kicker}>
          Your selection · {basket?.items.reduce((n, i) => n + i.quantity, 0) ?? 0} items
        </Text>
        <Text style={s.title}>Your cart</Text>
        {notice}
        {stale && <Button label="Remove unavailable item" press={() => change(stale)} />}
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
              <View style={[s.filters, { alignItems: "center" }]}>
                <Button
                  label="−"
                  disabled={busy || i.quantity <= 1}
                  press={() => change(i.lineId, i.quantity - 1)}
                />
                <Text style={s.body}>{i.quantity}</Text>
                <Button
                  label="+"
                  disabled={busy || i.quantity >= 99}
                  press={() => change(i.lineId, i.quantity + 1)}
                />
                <Button
                  label="Edit"
                  disabled={busy}
                  press={() =>
                    navigation.navigate("FoodDetails", {
                      id: i.itemId,
                      from: "Cart",
                      edit: { lineId: i.lineId, quantity: i.quantity, optionIds: i.choices.map((c) => c.id) },
                    })
                  }
                />
                <Button label="Remove" disabled={busy} press={() => change(i.lineId)} />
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
              <Button
                primary
                disabled={busy}
                label={token ? "Checkout" : "Sign in or register to checkout"}
                press={() => (token ? navigation.navigate("Checkout") : navigation.navigate("Register"))}
              />
              <View style={s.filters}>
                <Button
                  disabled={busy}
                  label={removeAll ? "Confirm clear cart" : "Clear cart"}
                  press={() => (removeAll ? change() : confirm(true))}
                />
                {removeAll && <Button label="Cancel" press={() => confirm(false)} />}
              </View>
            </>
          ) : (
            <>
              <Text style={s.body}>Your cart is empty.</Text>
              <Button primary label="Browse the menu" press={() => navigation.navigate("Menu")} />
            </>
          ))}
        {pending && token && (
          <Button label="Check last payment" press={() => navigation.navigate("Checkout")} />
        )}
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

export function Checkout({ navigation }: NativeStackScreenProps<Routes, "Checkout">) {
  const token = useAuth().session?.token;
  const [review, setReview] = useState<Review>();
  const [address, setAddress] = useState("");
  const [sheet, setSheet] = useState(false);
  const [popup, setPopup] = useState<Window | null>(null);
  const [payment, setPayment] = useState<Payment>();
  const [order, setOrder] = useState<{ id: number; address: string; totalCents: number }>();
  const { run, busy, notice, report } = useAction();
  async function preview(value?: string) {
    const result = await send("/cart/checkout", token, "POST", { address: value });
    setReview(result);
    setAddress(result.address);
  }
  async function verify(ref: string) {
    const result = await send("/payments/" + ref, token);
    if (result.orderId) {
      setOrder(await send("/orders/" + result.orderId, token));
    } else if (["abandoned", "failed"].includes(result.status)) {
      setPayment(undefined);
      await preview();
      report("Payment was not completed. Review your order to try again.");
    } else report("Payment is pending. Check again after completing Paystack.");
  }
  useEffect(() => {
    if (token)
      void run(async () => {
        const latest = await send("/payments/latest", token);
        if (latest && !latest.orderId && latest.url) {
          setPayment(latest);
          await verify(latest.reference);
        } else await preview();
      });
  }, [token]);
  useEffect(() => {
    if (!popup || !payment || !token || order) return;
    const timer = setInterval(() => {
      if (!popup.closed || busy) return;
      clearInterval(timer);
      setPopup(null);
      void run(() => verify(payment.reference));
    }, 500);
    return () => clearInterval(timer);
  }, [popup, payment, order, token, busy]);

  function prepareWindow() {
    if (Platform.OS !== "web") return null;
    const child = window.open("about:blank", "_blank");
    if (!child) throw new Error("Allow pop-ups for checkout, then try again.");
    child.opener = null;
    return child;
  }
  async function open(link: Payment, child = prepareWindow()) {
    if (!/^https:\/\/checkout\.paystack\.com\//.test(link.url)) {
      child?.close();
      throw new Error("Invalid Paystack address.");
    }
    setPayment(link);
    if (child) {
      child.location.replace(link.url);
      setPopup(child);
    } else setSheet(true);
  }
  async function pay() {
    if (!review) return;
    const child = prepareWindow();
    try {
      const link = await send("/orders", token, "POST", {
        address: review.address,
        checkoutKey: review.checkoutKey,
      });
      await open(link, child);
    } catch (error) {
      child?.close();
      throw error;
    }
  }
  return (
    <SafeAreaView style={s.page}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.brand}>Loaf &amp; Purr</Text>
        <Text style={s.kicker}>{order ? "Payment confirmed" : "Secure checkout"}</Text>
        <Text style={s.title}>{order ? "Order placed!" : "Checkout"}</Text>
        {notice}
        {!token ? (
          <Button label="Sign in" press={() => navigation.navigate("Register")} />
        ) : order ? (
          <>
            <View style={s.card}>
              <Text style={s.name}>
                Order #{order.id} · {rand(order.totalCents)}
              </Text>
              <Text style={s.body}>Delivering to {order.address}</Text>
            </View>
            <Button primary label="View my orders" press={() => navigation.replace("Register")} />
            <Button label="Back to Discover" press={() => navigation.popTo("Discover")} />
          </>
        ) : (
          <>
            {payment ? (
              <>
                <Text style={s.body}>
                  Finish your payment on Paystack. Your receipt will appear here automatically.
                </Text>
                {sheet && (
                  <PaystackSheet
                    link={payment}
                    finish={() => {
                      setSheet(false);
                      void run(() => verify(payment.reference));
                    }}
                  />
                )}
                {payment.amount != null && (
                  <Text style={s.name}>
                    {rand(payment.amount)} · {payment.address}
                  </Text>
                )}
                <Text style={s.detail}>{payment.reference}</Text>
                <Button
                  primary
                  disabled={busy}
                  label="Check payment"
                  press={() => run(() => verify(payment.reference))}
                />
                <Button
                  disabled={busy}
                  label="Return to Paystack"
                  press={() => (popup && !popup.closed ? popup.focus() : run(() => open(payment)))}
                />
              </>
            ) : (
              review && (
                <>
                  <Field label="Delivery address" value={address} change={setAddress} />
                  <View style={s.card}>
                    {review.items.map((i) => (
                      <View key={i.lineId} style={s.header}>
                        <Text style={s.body}>
                          {i.quantity} × {i.name}
                        </Text>
                        <Text style={s.body}>{rand(i.totalCents)}</Text>
                      </View>
                    ))}
                    <Text style={s.detail}>Delivery · {rand(review.deliveryCents)}</Text>
                    <View style={s.header}>
                      <Text style={s.name}>Total</Text>
                      <Text style={s.name}>{rand(review.totalCents)}</Text>
                    </View>
                  </View>
                  <Text style={s.body}>
                    Choose your payment method on Paystack. Your card details stay with Paystack.
                  </Text>
                  {review.address !== address ? (
                    <Button
                      primary
                      disabled={busy}
                      label="Review new address"
                      press={() => run(() => preview(address))}
                    />
                  ) : (
                    <Button
                      primary
                      disabled={busy}
                      label={"Pay with Paystack · " + rand(review.totalCents)}
                      press={() => run(pay)}
                    />
                  )}
                </>
              )
            )}
            <Button label="Back to cart" press={() => navigation.goBack()} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
