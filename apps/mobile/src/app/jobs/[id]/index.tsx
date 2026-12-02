import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Linking, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { MapTile } from "@/components/art";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ProgressSteps } from "@/components/ProgressSteps";
import { SignaturePreview } from "@/components/SignaturePad";
import { Button, Card, EmptyState, Field, PressableScale, SectionTitle, Skeleton, StatusBadge } from "@/components/ui";
import { useJob } from "@/hooks/useJobs";
import { api, authHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { errorMessage } from "@/lib/errors";
import { formatDistance } from "@/lib/geo";
import type { Job } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { useSyncStatus } from "@/store/sync";
import { checkIn, completeJob, saveNotes } from "@/sync/actions";
import { requestSync } from "@/sync/runtime";
import { depth, fonts, radius, spacing, useAppTheme } from "@/theme";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, isDark } = useAppTheme();
  const { data: job, isLoading } = useJob(id);
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const online = useSyncStatus((s) => s.online);
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  useEffect(() => setNotes(job?.notes ?? ""), [job?.notes]);

  if (isLoading) {
    return (
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <Skeleton height={190} style={{ borderRadius: radius.md }} />
        <Skeleton height={120} />
        <Skeleton height={80} />
      </View>
    );
  }
  if (!job) return <EmptyState icon="alert-circle-outline" title="Job not found" message="It may have been reassigned." />;

  const open = job.status === "ASSIGNED" || job.status === "IN_PROGRESS";
  const checkedIn = job.checkIns.length > 0;
  const latestCheckIn = job.checkIns[job.checkIns.length - 1] ?? null;
  const steps = [
    { label: "Check in", done: checkedIn },
    { label: "Photos", done: job.photos.length > 0 },
    { label: "Notes", done: job.notes.trim().length > 0 },
    { label: "Signed", done: job.signature !== null },
    { label: "Complete", done: job.status === "COMPLETED" },
  ];

  async function run(label: string, task: () => Promise<unknown>) {
    setBusy(label);
    try {
      await task();
    } catch (err) {
      Alert.alert("Could not finish", errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function openReport() {
    const { url } = await api<{ url: string }>(`/jobs/${job!.id}/report-link`);
    await Linking.openURL(`${API_URL}${url}`);
  }

  async function cancelJob(current: Job) {
    await api(`/jobs/${current.id}`, { method: "PATCH", body: { status: "CANCELLED", version: current.version } });
    requestSync();
    await queryClient.invalidateQueries();
  }

  return (
    <View style={{ flex: 1 }}>
    <OfflineBanner />
    <ScrollView contentContainerStyle={{ paddingBottom: 56 }}>
      <Stack.Screen options={{ title: "Job" }} />

      <View style={[styles.hero, { backgroundColor: colors.ink, borderBottomColor: colors.primary }]}>
        <View style={styles.row}>
          <StatusBadge status={job.status} onDark />
          {job.hasPendingChanges ? (
            <View style={styles.inline}>
              <Ionicons name="cloud-upload" size={15} color={colors.warning} />
              <Text style={{ color: colors.warning, fontSize: 13, fontFamily: fonts.bodyBold }}>Not synced yet</Text>
            </View>
          ) : job.priority === "HIGH" ? (
            <View style={styles.inline}>
              <Ionicons name="flame" size={15} color={colors.danger} />
              <Text style={{ color: colors.danger, fontSize: 13, fontFamily: fonts.bodyBold }}>HIGH PRIORITY</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.heroTitle, { color: colors.onInk }]}>{job.title}</Text>
        <Text style={[styles.heroCustomer, { color: colors.primary }]}>{job.customerName}</Text>
        <View style={styles.inline}>
          <Ionicons name="location" size={15} color={colors.onInkMuted} />
          <Text style={{ color: colors.onInkMuted, fontFamily: fonts.body, flex: 1 }}>{job.address}</Text>
        </View>
        <View style={styles.inline}>
          <Ionicons name="time" size={15} color={colors.onInkMuted} />
          <Text style={{ color: colors.onInkMuted, fontFamily: fonts.mono, fontSize: 13 }}>{fmt(job.scheduledAt)}</Text>
          {isAdmin ? <Text style={{ color: colors.onInkMuted, fontFamily: fonts.body }}>· {job.assignee?.name ?? "Unassigned"}</Text> : null}
        </View>
        <MapTile
          label={`${job.lat.toFixed(4)}, ${job.lng.toFixed(4)}`}
          sublabel={latestCheckIn ? (latestCheckIn.onSite ? `ON SITE · ${formatDistance(latestCheckIn.distanceMeters)}` : `OFF SITE · ${formatDistance(latestCheckIn.distanceMeters)}`) : "Not checked in"}
          onSite={latestCheckIn ? latestCheckIn.onSite : null}
        />
        <View style={styles.actions}>
          {job.customerPhone ? (
            <ActionTile icon="call" label="Call" onPress={() => Linking.openURL(`tel:${job.customerPhone}`)} />
          ) : null}
          <ActionTile icon="navigate" label="Directions" onPress={() => openMaps(job)} />
        </View>
      </View>

      <View style={{ padding: spacing.lg, gap: spacing.md }}>
      {job.description ? (
        <Card>
          <Text style={{ color: colors.muted, fontSize: 12, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 1.2 }}>Brief</Text>
          <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: 16, lineHeight: 22 }}>{job.description}</Text>
        </Card>
      ) : null}

      <Card raised>
        <ProgressSteps steps={steps} />
      </Card>

      <SectionTitle>Check-in</SectionTitle>
      {job.checkIns.map((c) => (
        <Card key={c.id} rail={c.onSite ? colors.success : colors.warning}>
          <View style={[styles.row, { paddingLeft: spacing.sm }]}>
            <Text style={{ color: colors.text, fontFamily: fonts.mono, fontSize: 13 }}>{fmt(c.capturedAt)}</Text>
            <Text style={{ color: c.onSite ? colors.success : colors.warning, fontFamily: fonts.displaySemi, fontSize: 16, textTransform: "uppercase", letterSpacing: 0.8 }}>
              {c.onSite ? "On site" : "Off site"} · {formatDistance(c.distanceMeters)}
            </Text>
          </View>
        </Card>
      ))}
      {open ? (
        <Button
          title={checkedIn ? "Check in again" : "Check in at site"}
          icon="location-outline"
          variant={checkedIn ? "secondary" : "primary"}
          loading={busy === "checkin"}
          onPress={() => run("checkin", () => checkIn(job))}
        />
      ) : null}

      <SectionTitle>Photos</SectionTitle>
      <ScrollView horizontal contentContainerStyle={{ gap: spacing.sm }}>
        {job.photos.map((p) => (
          <View key={p.id} style={{ width: 128, gap: 4 }}>
            <Image
              source={p.url ? { uri: `${API_URL}${p.url}`, headers: authHeaders() } : { uri: p.localUri }}
              style={[styles.thumb, { backgroundColor: colors.border }, depth(1, isDark)]}
            />
            {p.note ? <Text numberOfLines={2} style={{ color: colors.muted, fontSize: 12 }}>{p.note}</Text> : null}
          </View>
        ))}
      </ScrollView>
      {job.photos.length === 0 ? <Text style={{ color: colors.muted, fontFamily: fonts.body }}>No photos yet.</Text> : null}
      {open ? (
        <Button title="Add photo" icon="camera-outline" variant="secondary" onPress={() => router.push(`/jobs/${job.id}/photo`)} />
      ) : null}

      <SectionTitle>Notes</SectionTitle>
      <Field label="Work notes" value={notes} onChangeText={setNotes} multiline editable={open} placeholder="What did you do?" />
      {open && notes !== job.notes ? (
        <Button title="Save notes" variant="secondary" loading={busy === "notes"} onPress={() => run("notes", () => saveNotes(job.id, notes))} />
      ) : null}

      <SectionTitle>Customer signature</SectionTitle>
      {job.signature ? (
        <>
          <SignaturePreview {...job.signature} />
          <Text style={{ color: colors.muted, fontFamily: fonts.body }}>Signed by {job.signature.signedBy} on {fmt(job.signature.signedAt)}</Text>
        </>
      ) : (
        <Text style={{ color: colors.muted, fontFamily: fonts.body }}>Not signed yet.</Text>
      )}
      {open ? (
        <Button
          title={job.signature ? "Sign again" : "Collect signature"}
          icon="create-outline"
          variant="secondary"
          onPress={() => router.push(`/jobs/${job.id}/signature`)}
        />
      ) : null}

      {open ? (
        <View style={{ marginTop: spacing.lg, gap: spacing.sm }}>
          <Button
            title="Mark job complete"
            icon="checkmark-circle-outline"
            disabled={!job.signature || !checkedIn}
            loading={busy === "complete"}
            onPress={() => run("complete", () => completeJob(job.id))}
          />
          {!checkedIn || !job.signature ? (
            <Text style={{ color: colors.muted, textAlign: "center", fontFamily: fonts.body }}>Check in and collect a signature to complete.</Text>
          ) : null}
        </View>
      ) : null}

      <SectionTitle>Report</SectionTitle>
      <Button
        title={online ? "Open PDF report" : "PDF report needs a connection"}
        icon="document-text-outline"
        variant="secondary"
        disabled={!online || job.hasPendingChanges}
        loading={busy === "report"}
        onPress={() => run("report", openReport)}
      />

      {isAdmin && open ? (
        <Button
          title="Cancel job"
          variant="danger"
          disabled={!online}
          loading={busy === "cancel"}
          onPress={() =>
            Alert.alert("Cancel this job?", "The technician will no longer be able to work on it.", [
              { text: "Keep", style: "cancel" },
              { text: "Cancel job", style: "destructive", onPress: () => run("cancel", () => cancelJob(job)) },
            ])
          }
        />
      ) : null}
      </View>
    </ScrollView>
    </View>
  );
}

function openMaps(job: Job) {
  const label = encodeURIComponent(job.address);
  const url =
    Platform.OS === "ios"
      ? `http://maps.apple.com/?ll=${job.lat},${job.lng}&q=${label}`
      : `geo:${job.lat},${job.lng}?q=${job.lat},${job.lng}(${label})`;
  void Linking.openURL(url);
}

function ActionTile({ icon, label, onPress }: { icon: "call" | "navigate"; label: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} style={[styles.tile, { borderColor: "#2C3630", backgroundColor: colors.inkSoft }]}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={[styles.tileText, { color: colors.onInk }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
  hero: { padding: spacing.lg, gap: spacing.sm, borderBottomWidth: 4, paddingBottom: spacing.xl },
  heroTitle: { fontSize: 38, lineHeight: 40, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 0.3, marginTop: spacing.xs },
  heroCustomer: { fontSize: 20, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 0.8 },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
  tile: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1.5, borderRadius: radius.sm, paddingVertical: 13 },
  tileText: { fontSize: 18, fontFamily: fonts.display, textTransform: "uppercase", letterSpacing: 0.8 },
  thumb: { width: 128, height: 96, borderRadius: radius.sm },
});
