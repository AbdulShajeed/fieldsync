import { useColorScheme } from "react-native";
import { useSettings } from "@/store/settings";

const light = {
  background: "#f4f5f7",
  card: "#ffffff",
  text: "#111827",
  muted: "#6b7280",
  border: "#e5e7eb",
  primary: "#2563eb",
  primaryText: "#ffffff",
  danger: "#dc2626",
  success: "#16a34a",
  warning: "#d97706",
  inputBackground: "#ffffff",
};

const dark: typeof light = {
  background: "#0b0f17",
  card: "#151b26",
  text: "#f3f4f6",
  muted: "#9ca3af",
  border: "#273041",
  primary: "#3b82f6",
  primaryText: "#ffffff",
  danger: "#f87171",
  success: "#4ade80",
  warning: "#fbbf24",
  inputBackground: "#1c2330",
};

export type Colors = typeof light;

export function useAppTheme() {
  const system = useColorScheme();
  const preference = useSettings((s) => s.theme);
  const isDark = preference === "system" ? system === "dark" : preference === "dark";
  return { isDark, colors: isDark ? dark : light };
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 16 } as const;
