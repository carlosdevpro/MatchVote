import NotificationBell from "../components/NotificationBell";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter, useRootNavigationState } from "expo-router";
import { supabase } from "../lib/supabase";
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

        <Stack.Screen
          name="admin-portal"
          options={{
            headerShown: false,
            gestureEnabled: false,
          }}
        />

        <Stack.Screen name="my-players" options={{ title: "My Players" }} />
        <Stack.Screen name="my-player-profile" options={{ title: "Player Profile" }} />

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

      <ReviewerNavigation />
    </ThemeProvider>
  );
}


function ReviewerNavigation() {
  const {
    user,
    isLoading,
    isPasswordRecovery,
    signOut,
  } = useAuth();

  const { theme } = useAppTheme();
  const router = useRouter();
  const pathname = usePathname();
  const navigation = useRootNavigationState();
  const userId = user?.id ?? null;

  const [attempt, setAttempt] = useState(0);
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  const [result, setResult] = useState<{
    id: string;
    attempt: number;
    status: "administrator" | "ordinary" | "error";
  } | null>(null);

  useEffect(() => {
    let active = true;
    setResult(null);

    if (!userId || isPasswordRecovery) return;

    const id = userId;

    async function check() {
      try {
        const { data, error } =
          await supabase.rpc("is_pba_administrator_account");

        if (!active) return;

        setResult({
          id,
          attempt,
          status:
            error || typeof data !== "boolean"
              ? "error"
              : data
                ? "administrator"
                : "ordinary",
        });
      } catch {
        if (active) {
          setResult({ id, attempt, status: "error" });
        }
      }
    }

    void check();

    return () => {
      active = false;
    };
  }, [userId, isPasswordRecovery, attempt]);

  const status =
    result?.id === userId && result.attempt === attempt
      ? result.status
      : null;

  useEffect(() => {
    if (
      isLoading ||
      !navigation?.key ||
      isPasswordRecovery
    ) return;

    if (!userId && pathname === "/admin-portal") {
      router.replace("/sign-in");
      return;
    }

    if (!userId) return;

    if (
      status === "administrator" &&
      pathname !== "/admin-portal"
    ) {
      router.replace("/admin-portal");
    } else if (
      status === "ordinary" &&
      pathname === "/admin-portal"
    ) {
      router.replace("/my-account");
    }
  }, [
    userId,
    status,
    pathname,
    navigation?.key,
    isLoading,
    isPasswordRecovery,
    router,
  ]);

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);
    setSignOutError("");

    try {
      await signOut();
    } catch {
      setSignOutError("Unable to sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  const blocked =
    isLoading ||
    (!isPasswordRecovery &&
      ((!userId && pathname === "/admin-portal") ||
        (!!userId &&
          (!status ||
            status === "error" ||
            (status === "administrator" &&
              pathname !== "/admin-portal") ||
            (status === "ordinary" &&
              pathname === "/admin-portal")))));

  if (!blocked) return null;

  return (
    <View
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: theme.background,
          zIndex: 9999,
          elevation: 9999,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          gap: 20,
        },
      ]}
    >
      <Text
        style={{
          color: theme.primary,
          fontSize: 42,
          fontWeight: "900",
        }}
      >
        PBA
      </Text>

      {status === "error" ? (
        <>
          <Text
            accessibilityRole="alert"
            style={{
              color: theme.text,
              fontSize: 18,
              textAlign: "center",
            }}
          >
            Unable to confirm your account permissions.
          </Text>

          <Pressable
            accessibilityRole="button"
            disabled={signingOut}
            onPress={() => setAttempt((value) => value + 1)}
            style={{
              backgroundColor: theme.primary,
              padding: 16,
              borderRadius: 10,
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "bold" }}>
              Retry
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={theme.primary} />

          <Text style={{ color: theme.text }}>
            Confirming account access...
          </Text>
        </>
      )}

      {!!userId && (
        <Pressable
          accessibilityRole="button"
          disabled={signingOut}
          onPress={handleSignOut}
          style={{ padding: 12 }}
        >
          <Text style={{ color: theme.secondaryText }}>
            {signingOut ? "Signing out..." : "Sign out"}
          </Text>
        </Pressable>
      )}

      {!!signOutError && (
        <Text style={{ color: theme.danger }}>
          {signOutError}
        </Text>
      )}
    </View>
  );
}
