import { Sora_300Light, Sora_400Regular, Sora_600SemiBold, useFonts } from "@expo-google-fonts/sora";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// MUST be the first import in the app: installs a working synchronous
// localStorage before any module or lazy useState initializer reads it.
import "@/lib/storage";

import { AlertHost } from "@/components/alert-host";
import { LanguageProvider } from "@/i18n";
import { ChildDataProvider } from "@/lib/child-data";
import { SessionProvider } from "@/lib/session";
// Side-effect import, kept after storage: calls ensureStorageMatchesProject so
// a change of Supabase project clears another school's cached login.
import "@/lib/supabase";
import { ThemeProvider, useTheme } from "@/theme";

SplashScreen.preventAutoHideAsync();

function Chrome() {
  const { c, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {/* Sits after the Stack so it paints above every screen. */}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.paper },
          animation: "fade",
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
      <AlertHost />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Sora_300Light,
    Sora_400Regular,
    Sora_600SemiBold,
  });

  useEffect(() => {
    // Hide on error too, otherwise a font CDN failure leaves the splash up
    // forever and the app looks hung rather than unstyled.
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <LanguageProvider>
          <SessionProvider>
            {/* Above the Stack, not inside the (tabs) group: the detail routes
                (attend, fees, notes, news, syllabus, note-reader) are siblings
                of (tabs), and they read the same child data. With no session
                its effect is a no-op, so /login costs nothing. */}
            <ChildDataProvider>
              <Chrome />
            </ChildDataProvider>
          </SessionProvider>
        </LanguageProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
