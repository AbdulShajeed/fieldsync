import { create } from "zustand";
import { secureStorage } from "@/lib/secureStorage";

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
    void secureStorage.setItem(KEY, theme);
  },
  restore: async () => {
    const saved = await secureStorage.getItem(KEY);
    if (saved === "light" || saved === "dark" || saved === "system") set({ theme: saved });
  },
}));
