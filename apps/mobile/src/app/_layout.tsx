import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { clearLocalData } from "@/db/database";
import { onSignOut, useAuth } from "@/store/auth";
import { useSettings } from "@/store/settings";
import { listenForNotificationTaps, registerForPushNotifications, unregisterPushToken } from "@/notifications";
import { connectRealtime } from "@/realtime/socket";
import { startSyncRuntime } from "@/sync/runtime";
import { useAppTheme } from "@/theme";

const queryClient = new QueryClient({
  // "always": the local screens read SQLite, so they must keep updating offline.
  // React Query would otherwise pause queries while the browser reports offline.
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000, networkMode: "always" },
    mutations: { networkMode: "always" },
  },
});

// Another person may sign in next on a shared device, so drop local data.
onSignOut(async () => {
  await unregisterPushToken();
  await clearLocalData();
  queryClient.clear();
});

export default function RootLayout() {
  const { isDark, colors } = useAppTheme();
  const ready = useAuth((s) => s.ready);
  const token = useAuth((s) => s.token);
  const signedIn = token !== null;

  useEffect(() => {
    void useAuth.getState().restore();
    void useSettings.getState().restore();
  }, []);

  useEffect(() => {
    if (!token) return;
    const stopSync = startSyncRuntime(queryClient);
    const stopRealtime = connectRealtime(token);
    const stopTaps = listenForNotificationTaps();
    void registerForPushNotifications();
    return () => {
      stopSync();
      stopRealtime();
      stopTaps();
    };
  }, [token]);

  const base = isDark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, background: colors.background, card: colors.card, text: colors.text, border: colors.border, primary: colors.primary },
  };

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={theme}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <Stack>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="jobs/[id]/index" options={{ title: "Job" }} />
            <Stack.Screen name="jobs/[id]/photo" options={{ title: "Add photo", presentation: "modal" }} />
            <Stack.Screen name="jobs/[id]/signature" options={{ title: "Signature", presentation: "modal" }} />
            <Stack.Screen name="admin/new-job" options={{ title: "New job", presentation: "modal" }} />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="login" options={{ headerShown: false }} />
          </Stack.Protected>
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
