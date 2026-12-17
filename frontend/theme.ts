import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8F0DD" },
  content: { padding: 24, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { fontFamily: "Cormorant", fontSize: 28, color: "#1D2436" },
  title: { fontFamily: "Cormorant", fontSize: 48, color: "#1D2436" },
  intro: { gap: 12, marginBottom: 18 },
  body: { fontFamily: "Karla", fontSize: 14, color: "#1D2436" },
  kicker: { fontFamily: "KarlaBold", fontSize: 10, color: "#2348BF", textTransform: "uppercase" },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  chip: { paddingHorizontal: 14, minHeight: 36, borderRadius: 18, borderWidth: 1, borderColor: "#1D2436", backgroundColor: "#FFF9ED", justifyContent: "center" },
  selected: { backgroundColor: "#2348BF", borderColor: "#2348BF" },
  chipText: { fontFamily: "KarlaBold", fontSize: 12, color: "#1D2436" },
  activeText: { color: "#FFF9ED" },
  card: { backgroundColor: "#FFF9ED", borderColor: "#1D2436", borderWidth: 1, borderRadius: 16, padding: 11, gap: 8 },
  line: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: 6 },
  name: { fontFamily: "Cormorant", fontSize: 25, color: "#1D2436" },
  price: { fontFamily: "Cormorant", fontSize: 20, color: "#B63C2B" },
  detail: { fontFamily: "Karla", fontSize: 12, color: "#666A78" },
  action: { fontFamily: "KarlaBold", fontSize: 11, color: "#2348BF" },
  retry: { paddingVertical: 16, fontFamily: "KarlaBold", color: "#2348BF" },
});
