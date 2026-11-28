import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Card, EmptyState, StatusBadge } from "@/components/ui";
import { useJobs } from "@/hooks/useJobs";
import type { LocalJob } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { useSyncStatus } from "@/store/sync";
import { requestSync } from "@/sync/runtime";
import { spacing, useAppTheme } from "@/theme";

type Filter = "active" | "done" | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "done", label: "Done" },
  { value: "all", label: "All" },
];

const isActive = (job: LocalJob) => job.status === "ASSIGNED" || job.status === "IN_PROGRESS";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function JobsScreen() {
  const { colors } = useAppTheme();
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const syncing = useSyncStatus((s) => s.state === "syncing");
  const { data } = useJobs();
  const [filter, setFilter] = useState<Filter>("active");

  const jobs = useMemo(() => {
    const all = data ?? [];
    if (filter === "active") return all.filter(isActive);
    if (filter === "done") return all.filter((j) => !isActive(j));
    return all;
  }, [data, filter]);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const selected = f.value === filter;
          return (
            <Pressable
              key={f.value}
              onPress={() => setFilter(f.value)}
              style={[styles.chip, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : "transparent" }]}
            >
              <Text style={{ color: selected ? colors.primaryText : colors.text, fontWeight: "600" }}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={jobs}
        keyExtractor={(job) => job.id}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, gap: spacing.md }}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={requestSync} />}
        ListEmptyComponent={
          <EmptyState
            icon="briefcase-outline"
            title={filter === "active" ? "No active jobs" : "Nothing here"}
            message="Pull down to sync. New jobs show up here, even when you are offline later."
          />
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/jobs/${item.id}`)}>
            <Card>
              <View style={styles.row}>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <StatusBadge status={item.status} />
              </View>
              <Text style={{ color: colors.muted }} numberOfLines={1}>
                {item.customerName} · {item.address}
              </Text>
              <View style={styles.row}>
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  {formatWhen(item.scheduledAt)}
                  {item.priority === "HIGH" ? "  ·  High priority" : ""}
                  {isAdmin && item.assignee ? `  ·  ${item.assignee.name}` : ""}
                </Text>
                {item.hasPendingChanges ? <Ionicons name="cloud-upload-outline" size={16} color={colors.warning} /> : null}
              </View>
            </Card>
          </Pressable>
        )}
      />

      {isAdmin ? (
        <Pressable
          accessibilityLabel="Create job"
          onPress={() => router.push("/admin/new-job")}
          style={[styles.fab, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={28} color={colors.primaryText} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: "row", gap: spacing.sm, padding: spacing.lg },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.lg, paddingVertical: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  title: { fontSize: 16, fontWeight: "600", flex: 1 },
  fab: {
    position: "absolute",
    right: spacing.xl,
    bottom: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});
