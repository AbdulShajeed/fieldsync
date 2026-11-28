import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold } from "@expo-google-fonts/barlow";
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed";
import { IBMPlexMono_500Medium } from "@expo-google-fonts/ibm-plex-mono";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { clearLocalData } from "@/db/database";
import { onSignOut, useAuth } from "@/store/auth";
import { useSettings } from "@/store/settings";
import { listenForNotificationTaps, registerForPushNotifications, unregisterPushToken } from "@/notifications";
import { connectRealtime } from "@/realtime/socket";
import { startSyncRuntime } from "@/sync/runtime";
import { fonts, useAppTheme } from "@/theme";

void SplashScreen.preventAutoHideAsync();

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
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    IBMPlexMono_500Medium,
  });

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
    colors: { ...base.colors, background: colors.background, card: colors.card, text: colors.text, border: colors.border, primary: colors.link },
  };

  const fontsReady = fontsLoaded || fontError !== null;
  useEffect(() => {
    if (fontsReady && ready) void SplashScreen.hideAsync();
  }, [fontsReady, ready]);

  if (!ready || !fontsReady) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.ink },
            headerTintColor: colors.onInk,
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: fonts.display, fontSize: 23 },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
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
