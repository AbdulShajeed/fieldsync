import { StyleSheet, Text, View } from "react-native";
import { ScrollView } from "react-native";
import { Alert } from "@/lib/alert";
import { Button, Card, Chip, SectionTitle } from "@/components/ui";
import { type ThemePreference, useSettings } from "@/store/settings";
import { useAuth } from "@/store/auth";
import { useSyncStatus } from "@/store/sync";
import { fonts, spacing, useAppTheme } from "@/theme";

const THEMES: { value: ThemePreference; label: string; icon: "phone-portrait-outline" | "sunny-outline" | "moon-outline" }[] = [
  { value: "system", label: "System", icon: "phone-portrait-outline" },
  { value: "light", label: "Light", icon: "sunny-outline" },
  { value: "dark", label: "Dark", icon: "moon-outline" },
];

export default function SettingsScreen() {
  const { colors } = useAppTheme();
  const user = useAuth((s) => s.user);
  const signOut = useAuth((s) => s.signOut);
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const pending = useSyncStatus((s) => s.pending);
  const initials = (user?.name ?? "?").split(" ").map((p) => p[0]).slice(0, 2).join("");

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
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 110 }}>
      <Card raised>
        <View style={styles.profile}>
          <View style={[styles.avatar, { backgroundColor: colors.primary, borderColor: colors.ink }]}>
            <Text style={[styles.avatarText, { color: colors.primaryText }]}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 26, lineHeight: 28, fontFamily: fonts.display, textTransform: "uppercase" }}>{user?.name}</Text>
            <Text style={{ color: colors.muted, fontFamily: fonts.mono, fontSize: 12 }}>{user?.email}</Text>
            <View style={[styles.role, { borderColor: colors.text }]}>
              <Text style={{ color: colors.text, fontFamily: fonts.displaySemi, fontSize: 12, textTransform: "uppercase", letterSpacing: 1 }}>
                {user?.role === "ADMIN" ? "Admin" : "Technician"}
              </Text>
            </View>
          </View>
        </View>
      </Card>

      <SectionTitle>Appearance</SectionTitle>
      <View style={styles.themes}>
        {THEMES.map((t) => (
          <Chip key={t.value} label={t.label} icon={t.icon} selected={theme === t.value} onPress={() => setTheme(t.value)} />
        ))}
      </View>

      <SectionTitle>Session</SectionTitle>
      <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={confirmSignOut} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  avatar: { width: 64, height: 64, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 28, fontFamily: fonts.display },
  role: { alignSelf: "flex-start", borderWidth: 1.5, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2, marginTop: 6 },
  themes: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
