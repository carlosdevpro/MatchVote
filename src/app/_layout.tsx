import { DarkTheme, Stack, ThemeProvider } from "expo-router";

import * as SplashScreen from "expo-splash-screen";

import { AnimatedSplashOverlay } from "@/components/animated-icon";

import { ClubProvider } from "../context/ClubContext";

// Prevent the splash screen from hiding automatically.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <ThemeProvider value={DarkTheme}>
      <ClubProvider>
        <AnimatedSplashOverlay />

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

          {/* Club registration */}
          <Stack.Screen
            name="create-club"
            options={{
              title: "Club Registration",
              headerShown: true,
            }}
          />

          {/* Club dashboard */}
          <Stack.Screen
            name="club-dashboard"
            options={{
              title: "Club Dashboard",
              headerShown: true,
            }}
          />

          {/* Team registration */}
          <Stack.Screen
            name="create-team"
            options={{
              title: "Team Registration",
              headerShown: true,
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
      </ClubProvider>
    </ThemeProvider>
  );
}
