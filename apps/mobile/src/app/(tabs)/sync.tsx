import { FlatList, StyleSheet, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { Button, Card, EmptyState, SectionTitle } from "@/components/ui";
import { discard, retryNow } from "@/db/outboxRepo";
import { useOutbox } from "@/hooks/useJobs";
import { useSyncStatus } from "@/store/sync";
import { afterLocalChange, requestSync } from "@/sync/runtime";
import type { MutationType } from "@/sync/types";
import { spacing, useAppTheme } from "@/theme";

const LABELS: Record<MutationType, string> = {
  CHECK_IN: "Check-in",
  ADD_PHOTO: "Photo",
  SET_SIGNATURE: "Signature",
  UPDATE_STATUS: "Status change",
  UPDATE_NOTES: "Notes",
};

const timeAgo = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString() : "Never");

export default function SyncScreen() {
  const { colors } = useAppTheme();
  const status = useSyncStatus();
  const { data: items = [] } = useOutbox();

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
    <FlatList
      data={items}
      keyExtractor={(i) => i.id}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      ListHeaderComponent={
        <View style={{ gap: spacing.md }}>
          <Card>
            <Row label="Connection" value={status.online ? "Online" : "Offline"} />
            <Row label="Status" value={status.state} />
            <Row label="Waiting to send" value={String(status.pending)} />
            <Row label="Last synced" value={timeAgo(status.lastSyncedAt)} />
            {status.lastError ? <Text style={{ color: colors.danger }}>{status.lastError}</Text> : null}
          </Card>
          <Button title="Sync now" icon="sync-outline" onPress={requestSync} loading={status.state === "syncing"} />
          {items.length > 0 ? <SectionTitle>Queue</SectionTitle> : null}
        </View>
      }
      ListEmptyComponent={<EmptyState icon="cloud-done-outline" title="All changes are synced" />}
      renderItem={({ item }) => (
        <Card>
          <View style={styles.row}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>{LABELS[item.type]}</Text>
            <Text style={{ color: item.status === "dead" ? colors.danger : colors.muted }}>
              {item.status === "dead" ? "Needs attention" : item.attempts > 0 ? `Retry ${item.attempts}` : "Waiting"}
            </Text>
          </View>
          <Text style={{ color: colors.muted }}>{item.jobTitle ?? "Unknown job"}</Text>
          {item.lastError ? <Text style={{ color: colors.muted, fontSize: 13 }}>{item.lastError}</Text> : null}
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
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.row}>
      <Text style={{ color: colors.muted }}>{label}</Text>
      <Text style={{ color: colors.text, fontWeight: "500" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
});
