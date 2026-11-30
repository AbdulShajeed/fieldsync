import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { JobCard } from "@/components/JobCard";
import { OfflineBanner } from "@/components/OfflineBanner";
import { Chip, EmptyState, Skeleton } from "@/components/ui";
import { useJobs } from "@/hooks/useJobs";
import { filterJobs, isActive, type JobFilter } from "@/lib/jobFilter";
import { useAuth } from "@/store/auth";
import { useSyncStatus } from "@/store/sync";
import { requestSync } from "@/sync/runtime";
import { depth, fonts, radius, spacing, useAppTheme } from "@/theme";

const FILTERS: { value: JobFilter; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "done", label: "Done" },
  { value: "all", label: "All" },
];

export default function JobsScreen() {
  const { colors, isDark } = useAppTheme();
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const name = useAuth((s) => s.user?.name.split(" ")[0]);
  const syncing = useSyncStatus((s) => s.state === "syncing");
  const pending = useSyncStatus((s) => s.pending);
  const { data, isLoading } = useJobs();
  const [filter, setFilter] = useState<JobFilter>("active");
  const [query, setQuery] = useState("");

  const all = useMemo(() => data ?? [], [data]);
  const jobs = useMemo(() => filterJobs(all, filter, query), [all, filter, query]);
  const searching = query.trim().length > 0;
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
      <View style={[styles.search, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search customer, address or job"
          placeholderTextColor={colors.muted}
          selectionColor={colors.primary}
          underlineColorAndroid="transparent"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="never"
          accessibilityRole="search"
          accessibilityLabel="Search jobs"
          style={[styles.searchInput, { color: colors.text }]}
        />
        {searching ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => setQuery("")}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        ) : null}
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
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          isLoading ? (
            <View style={{ gap: spacing.md }}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={112} style={{ borderRadius: radius.md }} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon={searching ? "search-outline" : "briefcase-outline"}
              title={searching ? "No matching jobs" : filter === "active" ? "No active jobs" : "Nothing here"}
              message={
                searching
                  ? `Nothing in ${filter === "all" ? "your jobs" : `${filter} jobs`} matches "${query.trim()}". Try another word or switch tabs.`
                  : "Pull down to sync. New jobs show up here, even when you are offline later."
              }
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
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 16, fontFamily: fonts.body, paddingVertical: spacing.sm },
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
