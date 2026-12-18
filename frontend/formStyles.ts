import { StyleSheet } from "react-native";

export const formStyles = StyleSheet.create({
  join: { backgroundColor: "#F8D4BF", padding: 18, gap: 10, borderRadius: 14 },
  link: { color: "#B63C2B", fontFamily: "KarlaBold", fontSize: 11 },
  field: { gap: 6 },
  inputRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, backgroundColor: "#FFF9ED",
    borderWidth: 1, borderColor: "#1D2436", borderRadius: 7 },
  input: { flex: 1, minHeight: 44, fontSize: 13 },
  primary: { alignSelf: "flex-start", backgroundColor: "#B63C2B", minHeight: 48, justifyContent: "center",
    borderRadius: 6, borderWidth: 1.5, borderColor: "#1D2436", paddingHorizontal: 18 },
  buttonText: { fontFamily: "KarlaBold", fontSize: 14, color: "#FFF9ED" },
});
