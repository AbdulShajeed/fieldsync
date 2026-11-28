import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router/js-tabs";
import { Platform } from "react-native";
import { SyncIndicator } from "@/components/SyncIndicator";
import { useAppTheme } from "@/theme";

export default function TabsLayout() {
  const { colors } = useAppTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        headerRight: () => <SyncIndicator />,
        // The default bar is a little short for icon and label in a browser.
        tabBarStyle: Platform.OS === "web" ? { height: 64, paddingBottom: 8 } : undefined,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Jobs",
          tabBarIcon: ({ color, size }) => <Ionicons name="briefcase-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="sync"
        options={{
          title: "Sync",
          tabBarIcon: ({ color, size }) => <Ionicons name="sync-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" color={String(color)} size={size} />,
        }}
      />
    </Tabs>
  );
}
