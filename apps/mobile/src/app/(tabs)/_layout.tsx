import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router/js-tabs";
import type { ColorValue } from "react-native";
import type { ComponentProps } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { SyncIndicator } from "@/components/SyncIndicator";
import { fonts, useAppTheme } from "@/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

function TabIcon({ name, focusedName, color, size, focused }: { name: IconName; focusedName: IconName; color: string; size: number; focused: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.iconWrap}>
      {focused ? <View style={[styles.indicator, { backgroundColor: colors.primary }]} /> : null}
      <Ionicons name={focused ? focusedName : name} color={color} size={size} />
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const icon = (name: IconName, focusedName: IconName) =>
    function renderIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
      return <TabIcon name={name} focusedName={focusedName} color={String(color)} size={size} focused={focused} />;
    };

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.ink },
        headerTintColor: colors.onInk,
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 26, letterSpacing: 1.2, textTransform: "uppercase" },
        headerTitleAlign: "left",
        headerRight: () => <SyncIndicator />,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onInkMuted,
        tabBarLabelStyle: { fontFamily: fonts.displaySemi, fontSize: 13, letterSpacing: 1, textTransform: "uppercase" },
        tabBarStyle: {
          backgroundColor: colors.ink,
          borderTopColor: colors.inkSoft,
          borderTopWidth: 1,
          // The default bar is a little short for icon and label in a browser.
          ...(Platform.OS === "web" ? { height: 68, paddingBottom: 8, paddingTop: 4 } : null),
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Jobs", tabBarIcon: icon("briefcase-outline", "briefcase") }} />
      <Tabs.Screen name="sync" options={{ title: "Sync", tabBarIcon: icon("sync-outline", "sync") }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: icon("options-outline", "options") }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: { alignItems: "center", justifyContent: "center", minWidth: 44 },
  indicator: { position: "absolute", top: -9, width: 34, height: 4, borderRadius: 2 },
});
