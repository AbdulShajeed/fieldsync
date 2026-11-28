import { Ionicons } from "@expo/vector-icons";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { OfflineBanner } from "@/components/OfflineBanner";
import { Alert } from "@/lib/alert";
import { Button, Card, EmptyState, SectionTitle, type IconName } from "@/components/ui";
import { discard, retryNow } from "@/db/outboxRepo";
import { useOutbox } from "@/hooks/useJobs";
import { useSyncStatus } from "@/store/sync";
import { afterLocalChange, requestSync } from "@/sync/runtime";
import type { MutationType } from "@/sync/types";
import { depth, fonts, radius, spacing, useAppTheme } from "@/theme";

const LABELS: Record<MutationType, string> = {
  CHECK_IN: "Check-in",
  ADD_PHOTO: "Photo",
  SET_SIGNATURE: "Signature",
  UPDATE_STATUS: "Status change",
  UPDATE_NOTES: "Notes",
};

const ICONS: Record<MutationType, IconName> = {
  CHECK_IN: "location",
  ADD_PHOTO: "camera",
  SET_SIGNATURE: "create",
  UPDATE_STATUS: "flag",
  UPDATE_NOTES: "document-text",
};

const timeAgo = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString() : "Never");

export default function SyncScreen() {
  const { colors, isDark } = useAppTheme();
  const status = useSyncStatus();
  const { data: items = [] } = useOutbox();
  const stateColor = !status.online ? colors.warning : status.state === "error" ? colors.danger : status.pending > 0 ? colors.warning : colors.primary;
  const headline = !status.online ? "Offline" : status.state === "syncing" ? "Syncing" : status.pending > 0 ? "Changes waiting" : "Up to date";

  function confirmDiscard(id: string) {
    Alert.alert("Discard this change?", "It will not be sent to the server. This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: async () => {
          await discard(id);
          await afterLocalChange();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <OfflineBanner />
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 110 }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <View style={[styles.status, { backgroundColor: colors.ink, borderColor: stateColor + "88" }, depth(2, isDark)]}>
              <View style={[styles.statusDot, { backgroundColor: stateColor }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.headline, { color: colors.onInk }]}>{headline}</Text>
                <Text style={{ color: colors.onInkMuted, fontFamily: fonts.mono, fontSize: 12 }}>Last synced {timeAgo(status.lastSyncedAt)}</Text>
              </View>
              <View style={styles.big}>
                <Text style={[styles.bigNumber, { color: stateColor }]}>{status.pending}</Text>
                <Text style={{ color: colors.onInkMuted, fontFamily: fonts.displaySemi, fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>waiting</Text>
              </View>
            </View>
            <Card>
              <Row label="Connection" value={status.online ? "Online" : "Offline"} />
              <Row label="Status" value={status.state} />
              <Row label="Waiting to send" value={String(status.pending)} />
              {status.lastError ? <Text style={{ color: colors.danger, fontFamily: fonts.body }}>{status.lastError}</Text> : null}
            </Card>
            <Button title="Sync now" icon="sync" onPress={requestSync} loading={status.state === "syncing"} />
            {items.length > 0 ? <SectionTitle>Queue</SectionTitle> : null}
          </View>
        }
        ListEmptyComponent={<EmptyState icon="cloud-done" title="All changes are synced" message="Anything you do offline waits here until the phone is back online." />}
        renderItem={({ item }) => (
          <Card rail={item.status === "dead" ? colors.danger : colors.warning}>
            <View style={[styles.row, { paddingLeft: spacing.sm }]}>
              <View style={styles.inline}>
                <Ionicons name={ICONS[item.type]} size={18} color={colors.text} />
                <Text style={{ color: colors.text, fontFamily: fonts.display, fontSize: 19, textTransform: "uppercase", letterSpacing: 0.6 }}>{LABELS[item.type]}</Text>
              </View>
              <Text style={{ color: item.status === "dead" ? colors.danger : colors.muted, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 0.8, fontSize: 14 }}>
                {item.status === "dead" ? "Needs attention" : item.attempts > 0 ? `Retry ${item.attempts}` : "Waiting"}
              </Text>
            </View>
            <Text style={{ color: colors.muted, fontFamily: fonts.body, paddingLeft: spacing.sm }}>{item.jobTitle ?? "Unknown job"}</Text>
            {item.lastError ? <Text style={{ color: colors.muted, fontSize: 13, fontFamily: fonts.body, paddingLeft: spacing.sm }}>{item.lastError}</Text> : null}
            {item.status === "dead" ? (
              <View style={styles.actions}>
                <View style={{ flex: 1 }}>
                  <Button
                    title="Retry"
                    variant="secondary"
                    onPress={async () => {
                      await retryNow(item.id);
                      await afterLocalChange();
                    }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Discard" variant="danger" onPress={() => confirmDiscard(item.id)} />
                </View>
              </View>
            ) : null}
          </Card>
        )}
      />
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.row}>
      <Text style={{ color: colors.muted, fontFamily: fonts.body }}>{label}</Text>
      <Text style={{ color: colors.text, fontFamily: fonts.mono, fontSize: 13 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  inline: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  status: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderWidth: 1.5, borderRadius: radius.md, padding: spacing.lg },
  statusDot: { width: 14, height: 14, borderRadius: 7 },
  headline: { fontSize: 28, lineHeight: 30, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 0.5 },
  big: { alignItems: "center" },
  bigNumber: { fontSize: 44, lineHeight: 46, fontFamily: fonts.display },
});
