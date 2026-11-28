import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

export type ThemePreference = "system" | "light" | "dark";

const KEY = "fieldsync.theme";

interface SettingsState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  restore: () => Promise<void>;
}

export const useSettings = create<SettingsState>((set) => ({
  theme: "system",
  setTheme: (theme) => {
    set({ theme });
    void SecureStore.setItemAsync(KEY, theme);
  },
  restore: async () => {
    const saved = await SecureStore.getItemAsync(KEY);
    if (saved === "light" || saved === "dark" || saved === "system") set({ theme: saved });
  },
}));
