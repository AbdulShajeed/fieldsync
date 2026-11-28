import { useColorScheme } from "react-native";
import { useSettings } from "@/store/settings";
import type { JobStatus } from "@/lib/types";

/**
 * FieldSync look: asphalt black, bone paper and one hi-vis lime accent.
 * Status colours are fixed across the app so a job reads the same everywhere.
 */
const light = {
  background: "#ECEAE1",
  card: "#FBFAF5",
  cardRaised: "#FFFFFF",
  text: "#0E1311",
  muted: "#5F675F",
  border: "#D3D0C3",
  /** Fills for the main action. Always paired with `primaryText`. */
  primary: "#C8F031",
  primaryText: "#0E1311",
  /** Plain text and icons that need to read as "actionable" on the page. */
  link: "#2D4A00",
  danger: "#C2301F",
  success: "#127A63",
  warning: "#C75B00",
  info: "#2F5FD0",
  inputBackground: "#FFFFFF",
  /** The dark bars (headers, tab bar, hero) look the same in both modes. */
  ink: "#0E1311",
  inkSoft: "#1A211D",
  onInk: "#F3F1E8",
  onInkMuted: "#9AA39B",
  skeleton: "#DEDBCE",
};

const dark: typeof light = {
  background: "#090C0B",
  card: "#131916",
  cardRaised: "#1A211D",
  text: "#F1EFE6",
  muted: "#98A29A",
  border: "#27302B",
  primary: "#C8F031",
  primaryText: "#0E1311",
  link: "#C8F031",
  danger: "#FF6B57",
  success: "#38D2B0",
  warning: "#FF9A3D",
  info: "#7FA3FF",
  inputBackground: "#0F1412",
  ink: "#050706",
  inkSoft: "#131916",
  onInk: "#F3F1E8",
  onInkMuted: "#8E988F",
  skeleton: "#1D2520",
};

export type Colors = typeof light;

export function useAppTheme() {
  const system = useColorScheme();
  const preference = useSettings((s) => s.theme);
  const isDark = preference === "system" ? system === "dark" : preference === "dark";
  return { isDark, colors: isDark ? dark : light };
}

export function statusColor(colors: Colors, status: JobStatus): string {
  return {
    ASSIGNED: colors.info,
    IN_PROGRESS: colors.warning,
    COMPLETED: colors.success,
    CANCELLED: colors.muted,
  }[status];
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 6, md: 10, lg: 14 } as const;

/** Font family names as registered by useFonts in the root layout. */
export const fonts = {
  display: "BarlowCondensed_700Bold",
  displaySemi: "BarlowCondensed_600SemiBold",
  body: "Barlow_400Regular",
  bodyMedium: "Barlow_500Medium",
  bodyBold: "Barlow_600SemiBold",
  mono: "IBMPlexMono_500Medium",
} as const;

/** Soft layered shadow that works on iOS, Android and the web build. */
export function depth(level: 1 | 2 | 3, isDark: boolean) {
  const alpha = isDark ? 0.5 : 0.14;
  const size = { 1: 3, 2: 8, 3: 16 }[level];
  return {
    shadowColor: "#000",
    shadowOpacity: alpha,
    shadowRadius: size,
    shadowOffset: { width: 0, height: Math.ceil(size / 2) },
    elevation: level * 2,
  } as const;
}
