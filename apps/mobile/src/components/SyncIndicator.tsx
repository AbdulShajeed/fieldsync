import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text } from "react-native";
import { requestSync } from "@/sync/runtime";
import { useSyncStatus } from "@/store/sync";
import { useAppTheme } from "@/theme";

/** Small header pill showing offline state and how many changes are waiting. */
export function SyncIndicator() {
  const { colors } = useAppTheme();
  const { state, pending, online, lastSyncedAt } = useSyncStatus();
  // Before the first sync finishes there is nothing to call "synced" yet.
  const firstSync = lastSyncedAt === null && state !== "error";

  const label = !online ? "Offline" : state === "syncing" || firstSync ? "Syncing" : pending > 0 ? `${pending} waiting` : "Synced";
  const icon = !online
    ? "cloud-offline-outline"
    : state === "syncing" || firstSync
      ? "sync-outline"
      : pending > 0
        ? "cloud-upload-outline"
        : "cloud-done-outline";
  const tint = !online ? colors.warning : state === "error" ? colors.danger : colors.muted;

  return (
    <Pressable onPress={requestSync} style={styles.pill} accessibilityLabel={`Sync status: ${label}`}>
      <Ionicons name={icon} size={16} color={tint} />
      <Text style={[styles.text, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12 },
  text: { fontSize: 13, fontWeight: "500" },
});
