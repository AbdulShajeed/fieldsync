import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, ScrollView, Text } from "react-native";
import { Alert } from "@/lib/alert";
import { Button, Field } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { addPhoto } from "@/sync/actions";
import { fonts, spacing, useAppTheme } from "@/theme";

export default function AddPhotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function pick(source: "camera" | "library") {
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", `Allow ${source} access in Settings to add photos.`);
      return;
    }
    // Low quality keeps photos small enough to queue offline and sync on slow networks.
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.5, base64: true };
    const result =
      source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const asset = result.canceled ? null : result.assets[0];
    if (asset?.base64) setPhoto({ uri: asset.uri, base64: asset.base64 });
  }

  async function save() {
    if (!photo) return;
    setSaving(true);
    try {
      await addPhoto(id, photo, note.trim());
      router.back();
    } catch (err) {
      Alert.alert("Could not save photo", errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      {photo ? (
        <Image source={{ uri: photo.uri }} style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 12 }} />
      ) : (
        <Text style={{ color: colors.muted, fontFamily: fonts.body }}>Take a photo of the work, or pick one from the gallery.</Text>
      )}
      <Button title={photo ? "Retake" : "Take photo"} icon="camera-outline" variant={photo ? "secondary" : "primary"} onPress={() => pick("camera")} />
      <Button title="Choose from gallery" icon="images-outline" variant="secondary" onPress={() => pick("library")} />
      <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="For example: before repair" maxLength={500} />
      <Button title="Save photo" onPress={save} loading={saving} disabled={!photo} />
    </ScrollView>
  );
}
