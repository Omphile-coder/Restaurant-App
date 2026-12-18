import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { chosen, defaults, loadOptions, quote, rand, toggle, type Options } from "./customisation";
import { styles } from "./theme";
import { formStyles } from "./formStyles";

type Actions = { edit?: { lineId:number; quantity:number; optionIds:number[] }; done:()=>void };
export default function CustomiseFood({ id, ...actions }: Actions & { id: number }) {
  const [menu, setMenu] = useState<Options | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let active = true;
    setFailed(false);
    loadOptions(id, controller.signal).then(data => {
      if (active) setMenu(data);
    }).catch(() => {
      if (active) setFailed(true);
    }).finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, attempt]);

  if (failed) return (
    <Pressable accessibilityRole="button" onPress={() => setAttempt(n => n + 1)}>
      <Text style={styles.retry}>Could not load options. Try again</Text>
    </Pressable>
  );
  if (!menu) return <ActivityIndicator accessibilityLabel="Loading options" color="#2348BF" />;
  return <Picker {...actions} menu={menu} />;
}

function Picker({ menu, edit, done }: Actions & { menu: Options }) {
  const [ids, setIds] = useState(() => edit?.optionIds ?? defaults(menu.groups));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const missing = menu.groups.find(g => chosen(g, ids).length < g.minimum);
  return (
    <View style={s.stack}>
      <Text style={[styles.price, s.base]}>{rand(menu.baseCents)}</Text>
      {menu.groups.map(group => {
        const single = group.maximum === 1;
        const count = chosen(group, ids).length;
        const optional = single && group.minimum === 0;
        const choices = optional ? [...group.options, null] : group.options;
        return (
          <View key={group.id} style={s.group}>
            <Text style={s.title}>{group.name} &#183; {group.minimum === 0 ? "Optional" : "Choose " + group.minimum}</Text>
            {choices.map(option => {
              const selected = option ? ids.includes(option.id) : count === 0;
              const disabled = busy || (!single && !selected && count >= group.maximum);
              const name = option?.name ?? (group.name === "Drinks" ? "No drink" : "None");
              const label = !option ? "R0.00" : option.extraCents ? "+" + rand(option.extraCents) : group.name === "Remove ingredients" ? "REMOVE" : "INCLUDED";
              return (
                <Pressable key={option?.id ?? "none"} accessibilityRole={single ? "radio" : "checkbox"}
                  accessibilityLabel={name + ", " + label} accessibilityState={{ checked: selected, disabled }}
                  disabled={disabled} style={[s.row, selected && s.selected]}
                  onPress={() => {
                    setMessage("");
                    setIds(old => option ? toggle(group, old, option.id) : old.filter(id => !group.options.some(o => o.id === id)));
                  }}>
                  <Text style={selected ? styles.action : styles.detail}>{selected ? "\u25C9" : "\u25CB"}</Text>
                  <Text style={[styles.body, s.name]}>{name}</Text>
                  <Text style={selected ? styles.action : styles.detail}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        );
      })}
      {!!message && <Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: 18 },
  base: { fontSize: 28 },
  group: { gap: 9 },
  title: { fontFamily: "Cormorant", fontSize: 20, color: "#1D2436" },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, minHeight: 46, borderWidth: 1, borderColor: "#1D2436", borderRadius: 10, backgroundColor: "#FFF9ED" },
  selected: { backgroundColor: "#B7D9F2" },
  name: { flex: 1, textAlign: "center" },
  stepper: { flexDirection: "row", gap: 30, alignItems: "center" },
  step: { width: 44, minHeight: 44, justifyContent: "center", alignItems: "center" },
  quantity: { position: "absolute", left: 44, width: 30, textAlign: "center" },
  total: { color: "#B63C2B", fontFamily: "KarlaBold", fontSize: 13 },
  dim: { opacity: 0.55 },
});
