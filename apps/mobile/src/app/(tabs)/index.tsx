import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { JobCard } from "@/components/JobCard";
import { OfflineBanner } from "@/components/OfflineBanner";
import { Chip, EmptyState, Skeleton } from "@/components/ui";
import { useJobs } from "@/hooks/useJobs";
import type { LocalJob } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { useSyncStatus } from "@/store/sync";
import { requestSync } from "@/sync/runtime";
import { depth, fonts, radius, spacing, useAppTheme } from "@/theme";

type Filter = "active" | "done" | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "done", label: "Done" },
  { value: "all", label: "All" },
];

const isActive = (job: LocalJob) => job.status === "ASSIGNED" || job.status === "IN_PROGRESS";

export default function JobsScreen() {
  const { colors, isDark } = useAppTheme();
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const name = useAuth((s) => s.user?.name.split(" ")[0]);
  const syncing = useSyncStatus((s) => s.state === "syncing");
  const pending = useSyncStatus((s) => s.pending);
  const { data, isLoading } = useJobs();
  const [filter, setFilter] = useState<Filter>("active");

  const all = useMemo(() => data ?? [], [data]);
  const jobs = useMemo(() => {
    if (filter === "active") return all.filter(isActive);
    if (filter === "done") return all.filter((j) => !isActive(j));
    return all;
  }, [all, filter]);
  const openCount = all.filter(isActive).length;
  const highCount = all.filter((j) => isActive(j) && j.priority === "HIGH").length;

  const header = (
    <View style={styles.header}>
      <Text style={[styles.hello, { color: colors.muted }]}>
        {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
      </Text>
      <Text style={[styles.greeting, { color: colors.text }]}>{name ? `On the clock, ${name}` : "Today"}</Text>
      <View style={styles.tiles}>
        <Tile label="Open jobs" value={openCount} accent />
        <Tile label="High priority" value={highCount} danger={highCount > 0} />
        <Tile label="To send" value={pending} warn={pending > 0} />
      </View>
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <Chip key={f.value} label={f.label} selected={f.value === filter} onPress={() => setFilter(f.value)} />
        ))}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <OfflineBanner />
      <FlatList
        data={isLoading ? [] : jobs}
        keyExtractor={(job) => job.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 110, gap: spacing.md }}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={requestSync} tintColor={colors.primary} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          isLoading ? (
            <View style={{ gap: spacing.md }}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={112} style={{ borderRadius: radius.md }} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="briefcase-outline"
              title={filter === "active" ? "No active jobs" : "Nothing here"}
              message="Pull down to sync. New jobs show up here, even when you are offline later."
            />
          )
        }
        renderItem={({ item, index }) => <JobCard job={item} index={index} showAssignee={isAdmin} />}
      />

      {isAdmin ? (
        <Pressable
          accessibilityLabel="Create job"
          onPress={() => router.push("/admin/new-job")}
          style={({ pressed }) => [styles.fab, { backgroundColor: colors.primary, borderColor: colors.ink, transform: [{ scale: pressed ? 0.94 : 1 }] }, depth(3, isDark)]}
        >
          <Ionicons name="add" size={32} color={colors.primaryText} />
        </Pressable>
      ) : null}
    </View>
  );
}

function Tile({ label, value, accent, danger, warn }: { label: string; value: number; accent?: boolean; danger?: boolean; warn?: boolean }) {
  const { colors, isDark } = useAppTheme();
  const tone = danger ? colors.danger : warn ? colors.warning : colors.text;
  return (
    <View
      style={[
        styles.tile,
        accent
          ? { backgroundColor: colors.ink, borderColor: isDark ? colors.primary + "55" : colors.ink }
          : { backgroundColor: colors.card, borderColor: colors.border },
        depth(1, isDark),
      ]}
    >
      <Text style={[styles.tileValue, { color: accent ? colors.primary : tone }]}>{value}</Text>
      <Text style={[styles.tileLabel, { color: accent ? colors.onInkMuted : colors.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, marginBottom: spacing.xs },
  hello: { fontSize: 13, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 1.4, marginBottom: -8 },
  greeting: { fontSize: 36, lineHeight: 38, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 0.3 },
  tiles: { flexDirection: "row", gap: spacing.sm },
  tile: { flex: 1, borderWidth: 1, borderRadius: radius.md, paddingVertical: spacing.md, paddingHorizontal: spacing.md },
  tileValue: { fontSize: 38, lineHeight: 40, fontFamily: fonts.display },
  tileLabel: { fontSize: 11.5, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 1 },
  filters: { flexDirection: "row", gap: spacing.sm },
  fab: {
    position: "absolute",
    right: spacing.xl,
    bottom: spacing.xl,
    width: 62,
    height: 62,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
