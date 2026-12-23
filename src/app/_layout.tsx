import NotificationBell from "../components/NotificationBell";
import { AuthProvider } from "../context/AuthContext";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";

import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

import { AnimatedSplashOverlay } from "@/components/animated-icon";

import { ClubProvider, useClubs } from "../context/ClubContext";
import { FixtureProvider } from "../context/FixtureContext";
import { LiveMatchProvider } from "../context/LiveMatchContext";
import { PlayerAccountProvider } from "../context/PlayerAccountContext";
import { PlayerProvider } from "../context/PlayerContext";
import { TeamEventProvider } from "../context/TeamEventContext";

import { LocaleProvider } from "../context/LocaleContext";
import { AppThemeProvider } from "../context/ThemeContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { useLocale } from "../hooks/useLocale";

// ==========================================
// SPLASH SCREEN
// ==========================================

SplashScreen.preventAutoHideAsync();

// ==========================================
// ROOT APPLICATION LAYOUT
// ==========================================

// Provide access to club information and
// application branding throughout PBA.

export default function RootLayout() {
  return (
    <AuthProvider>
      <LocaleProvider>
        <ClubProvider>
          <PlayerAccountProvider>
            <PlayerProvider>
              <FixtureProvider>
                <TeamEventProvider>
                  <LiveMatchProvider>
                    <AppThemeProvider>
                      <AppNavigation />
                    </AppThemeProvider>
                  </LiveMatchProvider>
                </TeamEventProvider>
              </FixtureProvider>
            </PlayerProvider>
          </PlayerAccountProvider>
        </ClubProvider>
      </LocaleProvider>
    </AuthProvider>
  );
}

// ==========================================
// DYNAMIC APPLICATION NAVIGATION
// ==========================================

function AppNavigation() {
  // Retrieve the currently selected club.
  // Access application translations.

  const { t } = useLocale();

  const { activeClub } = useClubs();

  // Retrieve the default PBA theme.

  const { theme: platformTheme, isDark } = useAppTheme();

  // Retrieve the selected club's branding.

  const { theme: clubTheme } = useAppTheme(activeClub?.id);

  // ==========================================
  // LIGHT AND DARK NAVIGATION THEME
  // ==========================================

  const baseTheme = isDark ? DarkTheme : DefaultTheme;

  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: platformTheme.primary,
      background: platformTheme.background,
      card: platformTheme.surface,
      text: platformTheme.text,
      border: platformTheme.border,
      notification: platformTheme.danger,
    },
  };

  // ==========================================
  // CLUB-SPECIFIC NAVIGATION HEADERS
  // ==========================================

  // Club headers use the secondary club colour.
  // Text automatically contrasts with that colour.

  const clubHeaderOptions = {
    headerStyle: {
      backgroundColor: clubTheme.secondary,
    },

    headerTintColor: clubTheme.onSecondary,
  };

  // ==========================================
  // APPLICATION SCREENS
  // ==========================================

  return (
    <ThemeProvider value={navigationTheme}>
      <AnimatedSplashOverlay />

      <StatusBar style={isDark ? "light" : "dark"} />

      <Stack
        screenOptions={{
          headerRight: () => <NotificationBell />,

          headerStyle: {
            backgroundColor: platformTheme.surface,
          },

          headerTintColor: platformTheme.text,

          headerTitleStyle: {
            fontWeight: "bold",
          },

          headerShadowVisible: false,

          contentStyle: {
            backgroundColor: platformTheme.background,
          },

          animation: "slide_from_right",
        }}
      >
        {/* WELCOME SCREEN */}

        <Stack.Screen
          name="index"
          options={{
            title: t.matchVoting,
            headerShown: false,
          }}
        />

        {/* PBA AUTHENTICATION */}

        <Stack.Screen
          name="register"
          options={{ title: "Create Account" }}
        />

        <Stack.Screen
          name="sign-in"
          options={{ title: "Sign In" }}
        />

        <Stack.Screen
          name="my-account"
          options={{
            title: "My Account",
            headerBackVisible: false,
            gestureEnabled: false,
          }}
        />

        {/* PASSWORD RECOVERY */}

        <Stack.Screen
          name="forgot-password"
          options={{ title: "Forgot Password" }}
        />

        <Stack.Screen
          name="reset-password"
          options={{
            title: "Reset Password",
            headerBackVisible: false,
            gestureEnabled: false,
          }}
        />

        <Stack.Screen
          name="create-permanent-team"
          options={{ title: "Create a Team" }}
        />

        <Stack.Screen
          name="my-teams"
          options={{ title: "My Teams" }}
        />

        <Stack.Screen
          name="permanent-team-dashboard"
          options={{ title: "Team Dashboard" }}
        />

        <Stack.Screen name="join-permanent-team" options={{ title: "Join a Team" }} />
        <Stack.Screen name="permanent-coaching-staff" options={{ title: "Coaching Staff" }} />

        <Stack.Screen name="notification-centre" options={{ title: "Notifications" }} />

        <Stack.Screen name="permanent-manage-players" options={{ title: "Manage Players" }} />
        <Stack.Screen name="player-invitation" options={{ title: "Player Invitation", headerRight: () => null }} />
        {/* CLUB REGISTRATION */}

        <Stack.Screen
          name="create-club"
          options={{
            title: "Club Registration",
            headerShown: true,
          }}
        />

        {/* CLUB DASHBOARD */}

        <Stack.Screen
          name="club-dashboard"
          options={{
            title: "Club Dashboard",
            headerShown: true,
            ...clubHeaderOptions,
          }}
        />

        {/* TEAM REGISTRATION */}

        <Stack.Screen
          name="create-team"
          options={{
            title: "Team Registration",
            headerShown: true,
            ...clubHeaderOptions,
          }}
        />

        {/* CLUB SETTINGS */}

        <Stack.Screen
          name="club-settings"
          options={{
            title: "Club Settings",
            headerShown: true,
            ...clubHeaderOptions,
          }}
        />

        <Stack.Screen
          name="team-dashboard"
          options={{
            title: "Team Dashboard",
            headerShown: true,
            ...clubHeaderOptions,
          }}
        />
        <Stack.Screen
          name="team-settings"
          options={{
            title: "Team Settings",
            ...clubHeaderOptions,
          }}
        />
        {/* Player registration screen */}
        <Stack.Screen
          name="register-player"
          options={{
            title: "Register Player",
            ...clubHeaderOptions,
          }}
        />

        {/* SQUAD MANAGEMENT SCREEN */}

        <Stack.Screen
          name="manage-players"
          options={{
            ...clubHeaderOptions,
            title: t.manageSquad,
          }}
        />

        {/* MEMBERSHIP REQUESTS SCREEN */}

        <Stack.Screen
          name="membership-requests"
          options={{
            title: "Membership Requests",
            ...clubHeaderOptions,
          }}
        />
        {/* Individual player profile */}
        <Stack.Screen
          name="player-profile"
          options={{
            title: "Player Profile",
            ...clubHeaderOptions,
          }}
        />
        {/* Edit individual player details */}
        <Stack.Screen
          name="edit-player"
          options={{
            title: "Edit Player Details",
            ...clubHeaderOptions,
          }}
        />
        <Stack.Screen
          name="player-photo"
          options={{
            ...clubHeaderOptions,
            title: "Player Photograph",
          }}
        />

        {/* VOTING DEMONSTRATION */}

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
