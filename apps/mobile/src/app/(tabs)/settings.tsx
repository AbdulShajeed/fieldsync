import { ScrollView, Text } from "react-native";
import { Alert } from "@/lib/alert";
import { Button, Card, SectionTitle } from "@/components/ui";
import { type ThemePreference, useSettings } from "@/store/settings";
import { useAuth } from "@/store/auth";
import { useSyncStatus } from "@/store/sync";
import { spacing, useAppTheme } from "@/theme";

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export default function SettingsScreen() {
  const { colors } = useAppTheme();
  const user = useAuth((s) => s.user);
  const signOut = useAuth((s) => s.signOut);
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const pending = useSyncStatus((s) => s.pending);

  function confirmSignOut() {
    if (pending === 0) {
      void signOut();
      return;
    }
    Alert.alert(
      "Unsynced changes",
      `${pending} change(s) have not reached the server yet. Signing out will delete them from this phone.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Sign out anyway", style: "destructive", onPress: () => void signOut() },
      ],
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      <SectionTitle>Account</SectionTitle>
      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: "600" }}>{user?.name}</Text>
        <Text style={{ color: colors.muted }}>{user?.email}</Text>
        <Text style={{ color: colors.muted }}>{user?.role === "ADMIN" ? "Admin" : "Technician"}</Text>
      </Card>

      <SectionTitle>Appearance</SectionTitle>
      {THEMES.map((t) => (
        <Button
          key={t.value}
          title={t.label}
          variant={theme === t.value ? "primary" : "secondary"}
          onPress={() => setTheme(t.value)}
        />
      ))}

      <SectionTitle>Session</SectionTitle>
      <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={confirmSignOut} />
    </ScrollView>
  );
}
