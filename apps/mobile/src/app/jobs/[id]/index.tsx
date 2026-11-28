import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { SignaturePreview } from "@/components/SignaturePad";
import { Button, Card, EmptyState, Field, SectionTitle, StatusBadge } from "@/components/ui";
import { useJob } from "@/hooks/useJobs";
import { api, authHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { errorMessage } from "@/lib/errors";
import type { Job } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { useSyncStatus } from "@/store/sync";
import { checkIn, completeJob, saveNotes } from "@/sync/actions";
import { requestSync } from "@/sync/runtime";
import { spacing, useAppTheme } from "@/theme";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { data: job, isLoading } = useJob(id);
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const online = useSyncStatus((s) => s.online);
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  useEffect(() => setNotes(job?.notes ?? ""), [job?.notes]);

  if (isLoading) return null;
  if (!job) return <EmptyState icon="alert-circle-outline" title="Job not found" message="It may have been reassigned." />;

  const open = job.status === "ASSIGNED" || job.status === "IN_PROGRESS";
  const checkedIn = job.checkIns.length > 0;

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
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}>
      <Stack.Screen options={{ title: job.title }} />

      <Card>
        <View style={styles.row}>
          <StatusBadge status={job.status} />
          {job.hasPendingChanges ? (
            <View style={styles.inline}>
              <Ionicons name="cloud-upload-outline" size={16} color={colors.warning} />
              <Text style={{ color: colors.warning, fontSize: 13 }}>Not synced yet</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.h2, { color: colors.text }]}>{job.customerName}</Text>
        <Text style={{ color: colors.muted }}>{job.address}</Text>
        <Text style={{ color: colors.muted }}>Scheduled {fmt(job.scheduledAt)} · {job.priority.toLowerCase()} priority</Text>
        {isAdmin ? <Text style={{ color: colors.muted }}>Technician: {job.assignee?.name ?? "Unassigned"}</Text> : null}
        {job.description ? <Text style={{ color: colors.text, marginTop: spacing.xs }}>{job.description}</Text> : null}
        <View style={[styles.row, { marginTop: spacing.sm }]}>
          {job.customerPhone ? (
            <LinkButton icon="call-outline" label="Call" onPress={() => Linking.openURL(`tel:${job.customerPhone}`)} />
          ) : null}
          <LinkButton icon="navigate-outline" label="Directions" onPress={() => openMaps(job)} />
        </View>
      </Card>

      <SectionTitle>Check-in</SectionTitle>
      {job.checkIns.map((c) => (
        <Card key={c.id}>
          <View style={styles.row}>
            <Text style={{ color: colors.text }}>{fmt(c.capturedAt)}</Text>
            <Text style={{ color: c.onSite ? colors.success : colors.warning, fontWeight: "600" }}>
              {c.onSite ? "On site" : "Off site"} · {c.distanceMeters} m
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
          <View key={p.id} style={{ width: 120, gap: 4 }}>
            <Image
              source={p.url ? { uri: `${API_URL}${p.url}`, headers: authHeaders() } : { uri: p.localUri }}
              style={[styles.thumb, { backgroundColor: colors.border }]}
            />
            {p.note ? <Text numberOfLines={2} style={{ color: colors.muted, fontSize: 12 }}>{p.note}</Text> : null}
          </View>
        ))}
      </ScrollView>
      {job.photos.length === 0 ? <Text style={{ color: colors.muted }}>No photos yet.</Text> : null}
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
          <Text style={{ color: colors.muted }}>Signed by {job.signature.signedBy} on {fmt(job.signature.signedAt)}</Text>
        </>
      ) : (
        <Text style={{ color: colors.muted }}>Not signed yet.</Text>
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
            <Text style={{ color: colors.muted, textAlign: "center" }}>Check in and collect a signature to complete.</Text>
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
    </ScrollView>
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

function LinkButton({ icon, label, onPress }: { icon: "call-outline" | "navigate-outline"; label: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} style={[styles.inline, styles.link]}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <Text style={{ color: colors.primary, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  link: { paddingVertical: spacing.xs },
  h2: { fontSize: 18, fontWeight: "600" },
  thumb: { width: 120, height: 90, borderRadius: 8 },
});
