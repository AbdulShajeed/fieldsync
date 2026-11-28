import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import type { JobStatus } from "@/lib/types";
import { depth, fonts, radius, spacing, statusColor, useAppTheme } from "@/theme";
import { EmptyArt } from "./art";

export type IconName = ComponentProps<typeof Ionicons>["name"];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A pressable that squeezes slightly when touched. */
export function PressableScale({ children, style, scaleTo = 0.97, ...props }: PressableProps & { scaleTo?: number; style?: ViewStyle | ViewStyle[] }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(e) => {
        scale.value = withTiming(scaleTo, { duration: 90 });
        props.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, { damping: 14, stiffness: 260 });
        props.onPressOut?.(e);
      }}
      style={[animated, style]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Card({ children, style, rail, raised }: { children: ReactNode; style?: ViewStyle; rail?: string; raised?: boolean }) {
  const { colors, isDark } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: raised ? colors.cardRaised : colors.card, borderColor: colors.border },
        depth(raised ? 2 : 1, isDark),
        style,
      ]}
    >
      {rail ? <View style={[styles.rail, { backgroundColor: rail }]} /> : null}
      {children}
    </View>
  );
}

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
}

export function Button({ title, onPress, variant = "primary", icon, loading, disabled }: ButtonProps) {
  const { colors, isDark } = useAppTheme();
  const inactive = disabled || loading;
  const palette = {
    primary: { bg: colors.primary, fg: colors.primaryText, border: isDark ? "#E4FF8A" : colors.ink, plate: isDark ? "#7E9A12" : colors.ink },
    secondary: { bg: "transparent", fg: colors.text, border: colors.text, plate: colors.border },
    danger: { bg: "transparent", fg: colors.danger, border: colors.danger, plate: colors.danger + "55" },
  }[variant];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive }}
      onPress={onPress}
      disabled={inactive}
      scaleTo={0.98}
      style={[
        styles.button,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderBottomColor: palette.plate,
          opacity: inactive ? 0.45 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={19} color={palette.fg} /> : null}
          <Text style={[styles.buttonText, { color: palette.fg }]}>{title}</Text>
        </>
      )}
    </PressableScale>
  );
}

export function Field({ label, onDark, ...props }: TextInputProps & { label: string; onDark?: boolean }) {
  const { colors } = useAppTheme();
  const fg = onDark ? colors.onInk : colors.text;
  const muted = onDark ? colors.onInkMuted : colors.muted;
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.label, { color: muted }]}>{label}</Text>
      <TextInput
        placeholderTextColor={muted}
        selectionColor={colors.primary}
        {...props}
        style={[
          styles.input,
          {
            color: fg,
            backgroundColor: onDark ? colors.inkSoft : colors.inputBackground,
            borderColor: onDark ? "#2C3630" : colors.border,
          },
          props.multiline ? { minHeight: 96, textAlignVertical: "top" } : null,
          props.style,
        ]}
      />
    </View>
  );
}

const STATUS_LABEL: Record<JobStatus, string> = {
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function StatusBadge({ status, onDark }: { status: JobStatus; onDark?: boolean }) {
  const { colors } = useAppTheme();
  const tint = statusColor(colors, status);
  return (
    <View style={[styles.badge, { backgroundColor: onDark ? "#FFFFFF14" : tint + "1F", borderColor: tint + (onDark ? "AA" : "66") }]}>
      <View style={[styles.dot, { backgroundColor: tint }]} />
      <Text style={[styles.badgeText, { color: onDark ? colors.onInk : tint }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, message }: { icon: IconName; title: string; message?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.empty}>
      <EmptyArt icon={icon} />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {message ? <Text style={[styles.emptyMessage, { color: colors.muted }]}>{message}</Text> : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.sectionRow}>
      <View style={[styles.sectionTick, { backgroundColor: colors.primary, borderColor: colors.ink }]} />
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{children}</Text>
      <View style={[styles.sectionLine, { backgroundColor: colors.border }]} />
    </View>
  );
}

/** A pill-shaped choice, used in segmented rows and filters. */
export function Chip({ label, selected, onPress, icon }: { label: string; selected: boolean; onPress: () => void; icon?: IconName }) {
  const { colors } = useAppTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        { borderColor: selected ? colors.ink : colors.border, backgroundColor: selected ? colors.primary : "transparent" },
      ]}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? colors.primaryText : colors.muted} /> : null}
      <Text style={[styles.chipText, { color: selected ? colors.primaryText : colors.text }]}>{label}</Text>
    </PressableScale>
  );
}

/** Grey placeholder block that pulses while data loads. */
export function Skeleton({ height = 16, width = "100%", style }: { height?: number; width?: number | `${number}%`; style?: ViewStyle }) {
  const { colors } = useAppTheme();
  const o = useSharedValue(0.55);
  useEffect(() => {
    o.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.55, { duration: 700 })), -1);
  }, [o]);
  const animated = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ height, width, borderRadius: radius.sm, backgroundColor: colors.skeleton }, animated, style]} />;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
    overflow: "hidden",
  },
  rail: { position: "absolute", left: 0, top: 0, bottom: 0, width: 5 },
  button: {
    minHeight: 52,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  buttonText: { fontSize: 19, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 0.8 },
  label: { fontSize: 12, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 1.2 },
  input: {
    borderWidth: 1.5,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 13,
    fontSize: 16,
    fontFamily: fonts.body,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { fontSize: 13, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 0.9 },
  empty: { alignItems: "center", padding: spacing.xl, gap: spacing.sm, marginTop: 36 },
  emptyTitle: { fontSize: 26, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 0.6, marginTop: spacing.md },
  emptyMessage: { fontSize: 15, fontFamily: fonts.body, textAlign: "center", maxWidth: 290, lineHeight: 21 },
  sectionRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: spacing.xl, marginBottom: spacing.xs },
  sectionTick: { width: 12, height: 12, borderWidth: 1.5, transform: [{ rotate: "45deg" }] },
  sectionTitle: { fontSize: 18, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 1.2 },
  sectionLine: { flex: 1, height: 1.5 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
  },
  chipText: { fontSize: 15, fontFamily: fonts.bodyBold },
});
