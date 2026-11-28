import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";
import { Button, Field } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { spacing, useAppTheme } from "@/theme";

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
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.form}>
        <Text style={[styles.title, { color: colors.text }]}>FieldSync</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>Sign in to see your jobs.</Text>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="you@company.com"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          placeholder="Password"
          onSubmitEditing={submit}
        />
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <Button title="Sign in" onPress={submit} loading={loading} disabled={!email || !password} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center" },
  form: { padding: spacing.xl, gap: spacing.lg },
  title: { fontSize: 32, fontWeight: "700" },
  subtitle: { fontSize: 16, marginTop: -spacing.sm },
});
