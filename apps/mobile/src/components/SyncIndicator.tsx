import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { requestSync } from "@/sync/runtime";
import { useSyncStatus } from "@/store/sync";
import { fonts, useAppTheme } from "@/theme";
import { PressableScale } from "./ui";

/** Header pill showing offline state and how many changes are waiting. Sits on the dark header. */
export function SyncIndicator() {
  const { colors } = useAppTheme();
  const { state, pending, online, lastSyncedAt } = useSyncStatus();
  // Before the first sync finishes there is nothing to call "synced" yet.
  const firstSync = lastSyncedAt === null && state !== "error";

  const label = !online ? "Offline" : state === "syncing" || firstSync ? "Syncing" : pending > 0 ? `${pending} waiting` : "Synced";
  const icon = !online
    ? "cloud-offline"
    : state === "syncing" || firstSync
      ? "sync"
      : pending > 0
        ? "cloud-upload"
        : "checkmark-circle";
  const tint = !online ? colors.warning : state === "error" ? colors.danger : pending > 0 ? colors.warning : colors.primary;

  return (
    <PressableScale onPress={requestSync} accessibilityLabel={`Sync status: ${label}`} style={styles.wrap}>
      <View style={[styles.pill, { borderColor: tint + "88", backgroundColor: tint + "1A" }]}>
        <Ionicons name={icon} size={14} color={tint} />
        <Text style={[styles.text, { color: tint }]}>{label}</Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12 },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4 },
  text: { fontSize: 13, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 0.8 },
});
