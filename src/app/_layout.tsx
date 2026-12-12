import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";

import { AnimatedSplashOverlay } from "@/components/animated-icon";

// Prevent the splash screen from hiding automatically.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // Use a consistent dark theme on both the server
    // and the client to prevent hydration mismatches.
    <ThemeProvider value={DarkTheme}>
      {/* Display the application splash screen */}
      <AnimatedSplashOverlay />

      {/* Configure application navigation */}
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: "#101c16",
          },
          headerTintColor: "#ffffff",
          headerTitleStyle: {
            fontWeight: "bold",
          },
          headerShadowVisible: false,
          contentStyle: {
            backgroundColor: "#101c16",
          },
          animation: "slide_from_right",
        }}
      >
        {/* Welcome screen */}
        <Stack.Screen
          name="index"
          options={{
            title: "MatchVote",
            headerShown: false,
          }}
        />

        {/* Voting dashboard */}
        <Stack.Screen
          name="voting"
          options={{
            title: "Voting Dashboard",
            headerShown: true,
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}
