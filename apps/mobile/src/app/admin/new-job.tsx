import { useMutation, useQuery } from "@tanstack/react-query";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { Button, Field, SectionTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import type { Priority } from "@/lib/types";
import { useSyncStatus } from "@/store/sync";
import { requestSync } from "@/sync/runtime";
import { spacing, useAppTheme } from "@/theme";

interface Technician {
  id: string;
  name: string;
  email: string;
}

const PRIORITIES: Priority[] = ["LOW", "NORMAL", "HIGH"];

function slots() {
  const now = new Date();
  const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);
  const dayAfter = new Date(tomorrow);
  dayAfter.setDate(tomorrow.getDate() + 1);
  return [
    { label: "In 2 hours", date: inTwoHours },
    { label: "Tomorrow 10 AM", date: tomorrow },
    { label: "Day after 10 AM", date: dayAfter },
  ];
}

/** Admin only. Creating jobs needs a connection; technicians get them on their next sync. */
export default function NewJobScreen() {
  const { colors } = useAppTheme();
  const online = useSyncStatus((s) => s.online);
  const [form, setForm] = useState({ title: "", description: "", customerName: "", customerPhone: "", address: "", lat: "", lng: "" });
  const [priority, setPriority] = useState<Priority>("NORMAL");
  const [slot, setSlot] = useState(0);
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const technicians = useQuery({
    queryKey: ["technicians"],
    queryFn: () => api<{ technicians: Technician[] }>("/technicians").then((r) => r.technicians),
  });

  const create = useMutation({
    mutationFn: () =>
      api("/jobs", {
        method: "POST",
        body: {
          title: form.title,
          description: form.description,
          customerName: form.customerName,
          customerPhone: form.customerPhone || undefined,
          address: form.address,
          lat: Number(form.lat),
          lng: Number(form.lng),
          scheduledAt: slots()[slot]!.date.toISOString(),
          priority,
          assigneeId,
        },
      }),
    onSuccess: () => {
      requestSync();
      router.back();
    },
    onError: (err) => Alert.alert("Could not create job", errorMessage(err)),
  });

  async function fillMyLocation() {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") return;
    const pos = await Location.getCurrentPositionAsync({});
    setForm((f) => ({ ...f, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }));
  }

  const coordsValid = Number.isFinite(Number(form.lat)) && Number.isFinite(Number(form.lng)) && form.lat !== "" && form.lng !== "";
  const valid = form.title.trim().length >= 3 && form.customerName.trim().length >= 2 && form.address.trim().length >= 5 && coordsValid;

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      {!online ? <Text style={{ color: colors.warning }}>You are offline. Creating a job needs a connection.</Text> : null}
      <Field label="Title" value={form.title} onChangeText={set("title")} placeholder="Install smart door lock" />
      <Field label="Description" value={form.description} onChangeText={set("description")} multiline />
      <Field label="Customer name" value={form.customerName} onChangeText={set("customerName")} />
      <Field label="Customer phone" value={form.customerPhone} onChangeText={set("customerPhone")} keyboardType="phone-pad" />
      <Field label="Address" value={form.address} onChangeText={set("address")} />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field label="Latitude" value={form.lat} onChangeText={set("lat")} keyboardType="numbers-and-punctuation" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Longitude" value={form.lng} onChangeText={set("lng")} keyboardType="numbers-and-punctuation" />
        </View>
      </View>
      <Button title="Use my current location" icon="locate-outline" variant="secondary" onPress={fillMyLocation} />

      <SectionTitle>When</SectionTitle>
      <Chips options={slots().map((s) => s.label)} selected={slot} onSelect={setSlot} />

      <SectionTitle>Priority</SectionTitle>
      <Chips options={PRIORITIES.map((p) => p[0] + p.slice(1).toLowerCase())} selected={PRIORITIES.indexOf(priority)} onSelect={(i) => setPriority(PRIORITIES[i]!)} />

      <SectionTitle>Assign to</SectionTitle>
      {technicians.isLoading ? <Text style={{ color: colors.muted }}>Loading technicians...</Text> : null}
      {technicians.error ? <Text style={{ color: colors.danger }}>{errorMessage(technicians.error)}</Text> : null}
      <Chips
        options={["Unassigned", ...(technicians.data ?? []).map((t) => t.name)]}
        selected={assigneeId ? (technicians.data ?? []).findIndex((t) => t.id === assigneeId) + 1 : 0}
        onSelect={(i) => setAssigneeId(i === 0 ? null : (technicians.data?.[i - 1]?.id ?? null))}
      />

      <Button title="Create job" onPress={() => create.mutate()} loading={create.isPending} disabled={!valid || !online} />
    </ScrollView>
  );
}

function Chips({ options, selected, onSelect }: { options: string[]; selected: number; onSelect: (i: number) => void }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.chips}>
      {options.map((label, i) => {
        const active = i === selected;
        return (
          <Pressable
            key={label + i}
            onPress={() => onSelect(i)}
            style={[styles.chip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : "transparent" }]}
          >
            <Text style={{ color: active ? colors.primaryText : colors.text }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 6 },
});
