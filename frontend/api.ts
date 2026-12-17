import { Platform } from "react-native";

const host = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
export const api = process.env.EXPO_PUBLIC_API_URL ?? "http://" + host + ":3000";
