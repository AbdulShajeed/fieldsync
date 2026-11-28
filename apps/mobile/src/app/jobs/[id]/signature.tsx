import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { SignaturePad, type SignatureValue } from "@/components/SignaturePad";
import { Button, Field } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { saveSignature } from "@/sync/actions";
import { fonts, spacing, useAppTheme } from "@/theme";

export default function SignatureScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const [signature, setSignature] = useState<SignatureValue | null>(null);
  const [signedBy, setSignedBy] = useState("");
  const [padKey, setPadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const onChange = useCallback((value: SignatureValue | null) => setSignature(value), []);

  async function save() {
    if (!signature) return;
    setSaving(true);
    try {
      await saveSignature(id, { ...signature, signedBy: signedBy.trim() });
      router.back();
    } catch (err) {
      Alert.alert("Could not save signature", errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <View style={{ padding: spacing.lg, gap: spacing.md }}>
      <Text style={{ color: colors.muted, fontFamily: fonts.body }}>Ask the customer to sign below to confirm the work is done.</Text>
      <SignaturePad key={padKey} onChange={onChange} />
      <Button
        title="Clear"
        variant="secondary"
        onPress={() => {
          setPadKey((k) => k + 1);
          setSignature(null);
        }}
      />
      <Field label="Customer name" value={signedBy} onChangeText={setSignedBy} placeholder="Full name" autoCapitalize="words" />
      <Button title="Save signature" onPress={save} loading={saving} disabled={!signature || signedBy.trim().length < 2} />
    </View>
  );
}
