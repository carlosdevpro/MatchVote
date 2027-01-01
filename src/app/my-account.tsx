import OutstandingTasks from "../components/OutstandingTasks";
import { useState, useCallback } from "react";
import { Redirect, useRouter, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  useAuth,
  type AccountPreference,
} from "../context/AuthContext";

import { supabase } from "../lib/supabase";
import { getMyPbaPlayers, getMyPendingChildren } from "../lib/myPbaPlayers";
import { useAppTheme } from "../hooks/useAppTheme";
import ActionButton from "../components/ActionButton";

export default function MyAccountScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();

  const {
    session,
    user,
    profile,
    isLoading,
    isProfileLoading,
    isPasswordRecovery,
    profileError,
    refreshProfile,
    signOut,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [changingPreference, setChangingPreference] =
    useState(false);

  const [registrationSummary, setRegistrationSummary] =
    useState<{
      userId: string;
      count: number;
    } | null>(null);

  const [playerSummary, setPlayerSummary] =
    useState<{
      userId: string;
      count: number;
    } | null>(null);

  const registrationUserId = user?.id;

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setPlayerSummary(null);

      if (!registrationUserId || isPasswordRecovery) {
        return;
      }

      const userId = registrationUserId;

      async function loadPlayers() {
        try {
          const [players, pendingChildren] = await Promise.all([getMyPbaPlayers(), getMyPendingChildren()]);

          if (active) {
            setPlayerSummary({
              userId,
              count: players.length + pendingChildren.length,
            });
          }
        } catch {
          if (active) {
            setPlayerSummary({
              userId,
              count: -1,
            });
          }
        }
      }

      void loadPlayers();

      return () => {
        active = false;
      };
    }, [registrationUserId, isPasswordRecovery])
  );

  const playerCount =
    playerSummary &&
    playerSummary.userId === registrationUserId
      ? playerSummary.count
      : -1;

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setRegistrationSummary(null);

      if (!registrationUserId || isPasswordRecovery) {
        return;
      }

      async function loadRegistrations() {
        try {
          const { data, error } = await supabase.rpc(
            "get_my_pba_identity_applications"
          );

          if (error) throw error;

          if (active && registrationUserId) {
            setRegistrationSummary({
              userId: registrationUserId,
              count: Array.isArray(data) ? data.length : 0,
            });
          }
        } catch {
          if (active && registrationUserId) {
            setRegistrationSummary({
              userId: registrationUserId,
              count: -1,
            });
          }
        }
      }

      void loadRegistrations();

      return () => {
        active = false;
      };
    }, [registrationUserId, isPasswordRecovery])
  );

  const registrationCount =
    registrationSummary &&
    registrationSummary.userId === registrationUserId
      ? registrationSummary.count
      : 0;

  const preference = profile?.preferred_account_type;

  async function savePreference(
    value: AccountPreference
  ) {
    if (!user || busy) return;

    setBusy(true);
    setError("");

    try {
      const { data, error } = await supabase
        .from("profiles")
        .update({
          preferred_account_type: value,
        })
        .eq("id", user.id)
        .select("id")
        .single();

      if (error) throw error;

      if (!data) {
        throw new Error("Account preference was not saved.");
      }

      refreshProfile();
      setChangingPreference(false);
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Unable to save your account preference."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await signOut();
      router.replace("/");
    } catch {
      setError("Unable to sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function comingSoon(feature: string) {
    Alert.alert(
      feature,
      "This feature will be connected in the next development stage."
    );
  }

  if (isLoading) {
    return <ActivityIndicator color={theme.primary} />;
  }

  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  if (isPasswordRecovery) {
    return <Redirect href="/reset-password" />;
  }

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
    >
      <Text style={[styles.brand, { color: theme.primary }]}>
        PBA
      </Text>

      <Text style={[styles.tagline, { color: theme.text }]}>
        Play. Believe. Achieve.
      </Text>

      {isProfileLoading ? (
        <ActivityIndicator color={theme.primary} />
      ) : !profile ? (
        <View style={cardStyle}>
          <Text style={{ color: theme.danger }}>
            {profileError || "Loading your account profile..."}
          </Text>

          <ActionButton
            label="Retry"
            onPress={refreshProfile}
            variant="neutral"
          />
        </View>
      ) : !preference || changingPreference ? (
        <>
          <Text style={[styles.heading, { color: theme.text }]}>
            How will you use PBA?
          </Text>

          <Text style={{ color: theme.secondaryText }}>
            Choose your preferred account experience.
            You can change this at any time.
          </Text>

          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={() => savePreference("manager_coach")}
            style={cardStyle}
          >
            <Text style={styles.optionIcon}>📋</Text>

            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Manager / Coach
            </Text>

            <Text style={{ color: theme.secondaryText }}>
              Create teams, manage players, organise fixtures
              and manage matches.
            </Text>
          </Pressable>

          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={() =>
              savePreference("player_parent_guardian")
            }
            style={cardStyle}
          >
            <Text style={styles.optionIcon}>👥</Text>

            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Player / Parent / Guardian
            </Text>

            <Text style={{ color: theme.secondaryText }}>
              Join teams, manage availability, follow matches
              and participate in voting.
            </Text>
          </Pressable>

          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={() => savePreference("supporter_fan")}
            style={cardStyle}
          >
            <Text style={styles.optionIcon}>📣</Text>

            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Supporter / Fan
            </Text>

            <Text style={{ color: theme.secondaryText }}>
              Follow your favourite teams, view fixtures,
              receive live match updates and participate
              in eligible match voting.
            </Text>
          </Pressable>

          <Text style={{
            color: theme.secondaryText,
            textAlign: "center",
          }}>
            One account. Multiple roles.
          </Text>

          {busy && (
            <ActivityIndicator color={theme.primary} />
          )}

          {changingPreference && preference && (
            <ActionButton
              label="Cancel"
              onPress={() => {
                if (!busy) setChangingPreference(false);
              }}
              variant="neutral"
            />
          )}
        </>
      ) : (
        <>
          <Text style={[styles.heading, { color: theme.text }]}>
            Welcome, {profile.first_name}
          </Text>

          <Text style={{
            color: theme.secondaryText,
            fontSize: 16,
          }}>
            {preference === "manager_coach"
              ? "Manager / Coach"
              : preference === "supporter_fan"
                ? "Supporter / Fan"
                : "Player / Parent / Guardian"}
          </Text>

          <View style={cardStyle}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {preference === "supporter_fan"
                ? "My Football Community"
                : preference === "manager_coach"
                  ? "Team Management & Coaching"
                  : "My Football Teams"}
            </Text>

            {preference === "manager_coach" && (
              <ActionButton
                label="Create a Team" vectorIcon="plus-circle"
                onPress={() => router.push("/create-permanent-team")}
                variant="primary"
              />
            )}

            {preference === "manager_coach" && (
              <ActionButton
                label="Join a Coaching Team" vectorIcon="user-plus"
                onPress={() => router.push("/join-permanent-team")}
                variant="primary"
              />
            )}

            <>
            <OutstandingTasks />
            <ActionButton
              label="My Teams" vectorIcon="shield"
              onPress={() => router.push("/my-teams")}
              variant="primary"
            />
            </>
          </View>

          {preference !== "supporter_fan" && (
            <View style={cardStyle}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Player & Family
              </Text>

              <ActionButton
                label={
                  playerCount >= 0
                    ? `My Players (${playerCount})`
                    : "My Players"
                }
                vectorIcon="users"
                onPress={() => router.push("/my-players")}
                variant="primary"
              />

              <ActionButton label="Register a Player" vectorIcon="user-plus" onPress={() => router.push("/pba-register-player")} variant="primary" />
              {registrationCount !== 0 && (
                <ActionButton
                  label={
                    registrationCount > 0
                      ? `Permanent Player Registration (${registrationCount})`
                      : "Permanent Player Registration"
                  }
                  vectorIcon="users"
                  onPress={() =>
                    router.push("/identity-verification")
                  }
                  variant="primary"
                />
              )}

              <ActionButton
                label="Player Availability" vectorIcon="calendar"
                onPress={() => comingSoon("Player Availability")}
                variant="primary"
              />
            </View>
          )}

          <View style={cardStyle}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Matchday
            </Text>

            <ActionButton
              label="Upcoming Fixtures" vectorIcon="calendar"
              onPress={() => comingSoon("Upcoming Fixtures")}
              variant="primary"
            />

            <ActionButton
              label="Live Matches" vectorIcon="play-circle"
              onPress={() => comingSoon("Live Matches")}
              variant="primary"
            />

            <ActionButton
              label="Player Voting" vectorIcon="star"
              onPress={() => comingSoon("Player Voting")}
              variant="primary"
            />

            <ActionButton
              label="Results & Awards" vectorIcon="trophy"
              onPress={() => comingSoon("Results & Awards")}
              variant="primary"
            />
          </View>

          <View style={cardStyle}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Notifications
            </Text>

            <ActionButton
              label="My Notifications"
              onPress={() => router.push("/notification-centre")}
              variant="neutral"
            />
          </View>

          <View style={cardStyle}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Account Settings
            </Text>

            <Text style={{ color: theme.text }}>
              {profile.first_name} {profile.last_name}
            </Text>

            <Text style={{ color: theme.secondaryText }}>
              {user?.email}
            </Text>

            <ActionButton
              label="Change Account Preference"
              onPress={() => {
                if (!busy) setChangingPreference(true);
              }}
              variant="neutral"
            />
          </View>
        </>
      )}

      {!!error && (
        <Text
          accessibilityRole="alert"
          style={{ color: theme.danger }}
        >
          {error}
        </Text>
      )}

      <ActionButton
        label={busy ? "Please wait..." : "Sign out"}
        onPress={handleSignOut}
        variant="neutral"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
    padding: 24,
    paddingBottom: 48,
    gap: 16,
  },
  brand: {
    fontSize: 42,
    fontWeight: "900",
    textAlign: "center",
  },
  tagline: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 12,
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 20,
    gap: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
  },
  optionIcon: {
    fontSize: 32,
  },
});
