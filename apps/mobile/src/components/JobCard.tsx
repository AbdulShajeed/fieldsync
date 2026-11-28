import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import type { LocalJob } from "@/lib/types";
import { depth, fonts, radius, spacing, statusColor, useAppTheme } from "@/theme";
import { PressableScale, StatusBadge } from "./ui";

function when(iso: string) {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }),
    time: d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
  };
}

export function JobCard({ job, index, showAssignee }: { job: LocalJob; index: number; showAssignee: boolean }) {
  const { colors, isDark } = useAppTheme();
  const tint = statusColor(colors, job.status);
  const { day, time } = when(job.scheduledAt);
  const high = job.priority === "HIGH";

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 45).duration(280)}>
      <PressableScale accessibilityRole="button" onPress={() => router.push(`/jobs/${job.id}`)} scaleTo={0.985}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, depth(1, isDark)]}>
          <View style={[styles.rail, { backgroundColor: tint }]} />
          <View style={styles.timeCol}>
            <Text style={[styles.time, { color: colors.text }]} numberOfLines={1}>{time}</Text>
            <Text style={[styles.day, { color: colors.muted }]}>{day}</Text>
            {job.hasPendingChanges ? <Ionicons name="cloud-upload" size={16} color={colors.warning} style={{ marginTop: 6 }} /> : null}
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.body}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{job.title}</Text>
              {high ? (
                <View style={[styles.high, { backgroundColor: colors.danger }]}>
                  <Ionicons name="flame" size={12} color="#fff" />
                  <Text style={styles.highText}>High</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.customer, { color: colors.text }]} numberOfLines={1}>{job.customerName}</Text>
            <View style={styles.addrRow}>
              <Ionicons name="location-outline" size={14} color={colors.muted} />
              <Text style={[styles.addr, { color: colors.muted }]} numberOfLines={1}>{job.address}</Text>
            </View>
            <View style={styles.footer}>
              <StatusBadge status={job.status} />
              {showAssignee && job.assignee ? (
                <View style={styles.assignee}>
                  <Ionicons name="person-outline" size={13} color={colors.muted} />
                  <Text style={{ color: colors.muted, fontSize: 13, fontFamily: fonts.bodyMedium }}>{job.assignee.name}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", borderRadius: radius.md, borderWidth: 1, overflow: "hidden", paddingVertical: spacing.md, paddingRight: spacing.md },
  rail: { width: 6, marginRight: spacing.md, marginVertical: -spacing.md },
  timeCol: { width: 78, alignItems: "flex-start", justifyContent: "flex-start" },
  time: { fontSize: 14, fontFamily: fonts.mono },
  day: { fontSize: 12, fontFamily: fonts.bodyMedium, marginTop: 2, textTransform: "uppercase", letterSpacing: 0.4 },
  divider: { width: 1.5, marginHorizontal: spacing.md },
  body: { flex: 1, gap: 4 },
  titleRow: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", justifyContent: "space-between" },
  title: { flex: 1, fontSize: 21, lineHeight: 23, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 0.3 },
  high: { flexDirection: "row", alignItems: "center", gap: 3, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  highText: { color: "#fff", fontSize: 12, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 0.8 },
  customer: { fontSize: 15, fontFamily: fonts.bodyBold },
  addrRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  addr: { flex: 1, fontSize: 13.5, fontFamily: fonts.body },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  assignee: { flexDirection: "row", alignItems: "center", gap: 4 },
});
