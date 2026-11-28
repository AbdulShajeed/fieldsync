import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import { useSyncStatus } from "@/store/sync";
import { fonts, useAppTheme } from "@/theme";
import { HazardStripe } from "./art";

/** Shown while the phone has no connection. Work carries on and is saved locally. */
export function OfflineBanner() {
  const { colors } = useAppTheme();
  const online = useSyncStatus((s) => s.online);
  if (online) return null;
  return (
    <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOutUp.duration(160)} accessibilityRole="alert">
      <HazardStripe height={6} />
      <View style={[styles.bar, { backgroundColor: colors.ink }]}>
        <Ionicons name="cloud-offline" size={18} color={colors.primary} />
        <Text style={[styles.title, { color: colors.primary }]}>No signal</Text>
        <Text style={[styles.text, { color: colors.onInkMuted }]} numberOfLines={2}>
          Keep working. Changes are saved on this phone and sent later.
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  title: { fontSize: 16, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 1 },
  text: { flex: 1, fontSize: 13, fontFamily: fonts.body },
});
