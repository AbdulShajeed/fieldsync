import * as SecureStore from "expo-secure-store";

/** Small key-value store for the session. Uses the Keychain or Keystore on a phone. */
export const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};
