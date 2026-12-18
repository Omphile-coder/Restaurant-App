import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { Vault } from "./session";

const key = "restaurant.session.v1";
const native = Platform.OS === "android" || Platform.OS === "ios";

export const vault: Vault = {
  read: async () => native ? SecureStore.getItemAsync(key) : null,
  write: async value => {
    if (native) await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },
  clear: async () => {
    if (native) await SecureStore.deleteItemAsync(key);
  },
};

const guestKey = "restaurant.guestCart.v1";
let webGuest: string | null = null;

export const guestVault: Vault = {
  read: async () => native ? SecureStore.getItemAsync(guestKey) : webGuest,
  write: async value => {
    if (native) await SecureStore.setItemAsync(guestKey, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    else webGuest = value;
  },
  clear: async () => {
    if (native) await SecureStore.deleteItemAsync(guestKey);
    else webGuest = null;
  },
};
