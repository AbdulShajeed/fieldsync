import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { fonts, useAppTheme } from "@/theme";

export interface Step {
  label: string;
  done: boolean;
}

/** Row of steps with a bar that fills as the job moves toward done. */
export function ProgressSteps({ steps }: { steps: Step[] }) {
  const { colors } = useAppTheme();
  const doneCount = steps.filter((s) => s.done).length;
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withTiming(doneCount / steps.length, { duration: 600 });
  }, [doneCount, steps.length, fill]);
  const barStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: colors.text }]}>Job progress</Text>
        <Text style={[styles.count, { color: colors.muted }]}>
          {doneCount}/{steps.length}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        {doneCount > 0 ? <Animated.View style={[styles.bar, { backgroundColor: colors.primary, borderColor: colors.ink }, barStyle]} /> : null}
      </View>
      <View style={styles.steps}>
        {steps.map((s) => (
          <View key={s.label} style={styles.step}>
            <View style={[styles.node, s.done ? { backgroundColor: colors.primary, borderColor: colors.ink } : { borderColor: colors.border }]}>
              {s.done ? <Ionicons name="checkmark" size={14} color={colors.primaryText} /> : null}
            </View>
            <Text style={[styles.label, { color: s.done ? colors.text : colors.muted }]}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  title: { fontSize: 18, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 1 },
  count: { fontSize: 14, fontFamily: fonts.mono },
  track: { height: 10, borderRadius: 5, overflow: "hidden" },
  bar: { height: 10, borderRadius: 5, borderWidth: 1 },
  steps: { flexDirection: "row", justifyContent: "space-between" },
  step: { alignItems: "center", gap: 6, flex: 1 },
  node: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11.5, fontFamily: fonts.bodyBold, textTransform: "uppercase", letterSpacing: 0.5, textAlign: "center" },
});
