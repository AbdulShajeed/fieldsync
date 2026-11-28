import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { HazardStripe, Logo } from "@/components/art";
import { Button, Field } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { fonts, spacing, useAppTheme } from "@/theme";

export default function LoginScreen() {
  const { colors } = useAppTheme();
  const signIn = useAuth((s) => s.signIn);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[styles.container, { backgroundColor: colors.ink }]}>
      <HazardStripe height={14} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeInDown.duration(400)} style={styles.brand}>
          <Logo size={52} />
          <Text style={[styles.kicker, { color: colors.primary }]}>Field service, offline first</Text>
          <Text style={[styles.title, { color: colors.onInk }]}>
            FIELD<Text style={{ color: colors.primary }}>/</Text>SYNC
          </Text>
          <Text style={[styles.subtitle, { color: colors.onInkMuted }]}>Sign in to see today&apos;s jobs. Everything keeps working when the signal drops.</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(400)} style={styles.form}>
          <Field
            label="Email"
            onDark
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@company.com"
          />
          <Field
            label="Password"
            onDark
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            placeholder="Password"
            onSubmitEditing={submit}
          />
          {error ? (
            <View style={[styles.error, { borderColor: colors.danger }]}>
              <Text style={{ color: colors.danger, fontFamily: fonts.bodyMedium }}>{error}</Text>
            </View>
          ) : null}
          <Button title="Sign in" onPress={submit} loading={loading} disabled={!email || !password} />
        </Animated.View>
      </ScrollView>
      <HazardStripe height={6} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", padding: spacing.xl, gap: 36 },
  brand: { gap: spacing.sm },
  kicker: { fontSize: 14, fontFamily: fonts.displaySemi, textTransform: "uppercase", letterSpacing: 2, marginTop: spacing.md },
  title: { fontSize: 64, lineHeight: 64, fontFamily: fonts.display, letterSpacing: 1 },
  subtitle: { fontSize: 16, lineHeight: 22, fontFamily: fonts.body, maxWidth: 320 },
  form: { gap: spacing.lg },
  error: { borderWidth: 1.5, borderRadius: 6, padding: spacing.md, backgroundColor: "#FF6B5712" },
});
