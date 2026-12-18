import Constants from "expo-constants";
import { Platform } from "react-native";

const metro = Constants.expoConfig?.hostUri?.split(":")[0];
const fallback = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
const host = Platform.OS === "web" && typeof window !== "undefined" ? window.location.hostname :
  metro && !["localhost", "127.0.0.1"].includes(metro) ? metro : fallback;
export const api = (process.env.EXPO_PUBLIC_API_URL || "http://" + host + ":3000").replace(/\/+$/, "");
