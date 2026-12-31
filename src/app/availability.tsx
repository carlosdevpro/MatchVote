import PermanentFootballOperations from "../components/PermanentFootballOperations";

import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { useFixtures } from "../context/FixtureContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

import type { AvailabilityStatus } from "../types";

type AvailabilityFilter = "all" | AvailabilityStatus;

const filters: {
  value: AvailabilityFilter;
  label: string;
}[] = [
  { value: "all", label: "All Players" },
  { value: "available", label: "Available" },
  { value: "unavailable", label: "Unavailable" },
  { value: "unsure", label: "Unsure" },
  { value: "awaiting_response", label: "Awaiting Response" },
];

const statusLabels: Record<AvailabilityStatus, string> = {
  available: "Available",
  unavailable: "Unavailable",
  unsure: "Unsure",
  awaiting_response: "Awaiting response",
};

function formatDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function LegacyAvailabilityScreen() {
  const router = useRouter();

  const { fixtureId } = useLocalSearchParams<{
    fixtureId?: string;
  }>();

  const { activeTeam } = useClubs();
  const { activePlayerAccount } = usePlayerAccounts();

  const {
    activeTeamFixtures,
    getFixtureById,
    getFixturePlayers,
    getFixtureSummary,
  } = useFixtures();

  const clubId = activeTeam?.clubId ?? undefined;
  const { theme } = useAppTheme(clubId);
  const styles = createStyles(theme);

  const [filter, setFilter] = useState<AvailabilityFilter>("all");

  function getStatusColour(status: AvailabilityStatus) {
    switch (status) {
      case "available":
        return theme.success;
      case "unavailable":
        return "#DC2626";
      case "unsure":
        return "#D97706";
      default:
        return theme.secondaryText;
    }
  }

  if (
    !__DEV__ ||
    activePlayerAccount ||
    !activeTeam ||
    activeTeam.status !== "active"
  ) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>Availability Unavailable</Text>

        <Text style={styles.description}>
          Select an active team in Club Administration to manage player
          availability.
        </Text>

        <ActionButton
          label="Return"
          onPress={() => router.back()}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  const fixture = fixtureId ? getFixtureById(fixtureId) : null;

  // ==========================================
  // FIXTURE SELECTION
  // ==========================================

  if (!fixtureId) {
    const fixtures = activeTeamFixtures.filter(
      (item) => item.status === "scheduled" || item.status === "postponed",
    );

    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>Player Availability</Text>

        <Text style={styles.description}>
          {activeTeam.name} · {activeTeam.season}
        </Text>

        <Text style={styles.description}>
          Select a fixture to view individual player availability.
        </Text>

        {fixtures.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>No Upcoming Fixtures</Text>

            <Text style={styles.description}>
              Create a fixture to start collecting player availability.
            </Text>
          </View>
        )}

        {fixtures.map((item) => {
          const summary = getFixtureSummary(item.id);

          return (
            <View key={item.id} style={styles.card}>
              <Text style={styles.sectionTitle}>
                {activeTeam.name} vs {item.opposition}
              </Text>

              <Text style={styles.description}>{formatDate(item.date)}</Text>

              <Text style={styles.description}>Kick-off: {item.startTime}</Text>

              {item.arrivalTime && (
                <Text style={styles.description}>
                  Meet Time: {item.arrivalTime}
                </Text>
              )}

              {item.status === "postponed" && (
                <Text style={styles.warningText}>
                  Postponed — responses closed
                </Text>
              )}

              <Text style={styles.description}>
                Available: {summary.available}
                {" · "}
                Awaiting: {summary.awaitingResponse}
              </Text>

              <ActionButton
                label="View Player Availability"
                onPress={() => {
                  setFilter("all");

                  router.push({
                    pathname: "/availability",
                    params: { fixtureId: item.id },
                  });
                }}
                variant="primary"
                clubId={clubId}
              />
            </View>
          );
        })}

        <ActionButton
          label="Return"
          onPress={() => router.back()}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ==========================================
  // FIXTURE VALIDATION
  // ==========================================

  if (
    !fixture ||
    fixture.teamId !== activeTeam.id ||
    fixture.season !== activeTeam.season
  ) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>Fixture Unavailable</Text>

        <Text style={styles.description}>
          This fixture is no longer available for the selected team.
        </Text>

        <ActionButton
          label="Return"
          onPress={() => router.back()}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  const players = getFixturePlayers(fixture.id);
  const summary = getFixtureSummary(fixture.id);

  const filteredPlayers = players
    .filter((item) => filter === "all" || item.status === filter)
    .sort(
      (a, b) =>
        a.player.lastName.localeCompare(b.player.lastName) ||
        a.player.firstName.localeCompare(b.player.firstName),
    );

  const summaryItems = [
    {
      label: "Available",
      value: summary.available,
      colour: theme.success,
    },
    {
      label: "Unavailable",
      value: summary.unavailable,
      colour: "#DC2626",
    },
    {
      label: "Unsure",
      value: summary.unsure,
      colour: "#D97706",
    },
    {
      label: "Awaiting",
      value: summary.awaitingResponse,
      colour: theme.secondaryText,
    },
  ];

  // ==========================================
  // INDIVIDUAL PLAYER AVAILABILITY
  // ==========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Player Availability</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {activeTeam.name} vs {fixture.opposition}
        </Text>

        <Text style={styles.description}>{formatDate(fixture.date)}</Text>

        <Text style={styles.description}>Kick-off: {fixture.startTime}</Text>

        {fixture.arrivalTime && (
          <Text style={styles.description}>
            Meet Time: {fixture.arrivalTime}
          </Text>
        )}

        <Text style={styles.description}>
          Venue: {fixture.venue || "To be confirmed"}
        </Text>

        {fixture.status !== "scheduled" && (
          <Text style={styles.warningText}>
            Fixture {fixture.status} — responses closed
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Availability Summary</Text>

        <Text style={styles.description}>
          Registered players: {summary.totalPlayers}
        </Text>

        <View style={styles.summaryRow}>
          {summaryItems.map((item) => (
            <View key={item.label} style={styles.summaryItem}>
              <Text style={[styles.summaryNumber, { color: item.colour }]}>
                {item.value}
              </Text>

              <Text style={styles.summaryLabel}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={styles.sectionTitle}>Filter Players</Text>

      <View style={styles.filters}>
        {filters.map((item) => (
          <ActionButton
            key={item.value}
            label={item.label}
            onPress={() => setFilter(item.value)}
            variant={filter === item.value ? "primary" : "neutral"}
            clubId={clubId}
          />
        ))}
      </View>

      <Text style={styles.sectionTitle}>
        Players ({filteredPlayers.length})
      </Text>

      {filteredPlayers.length === 0 && (
        <View style={styles.card}>
          <Text style={styles.description}>No players match this filter.</Text>
        </View>
      )}

      {filteredPlayers.map((item) => (
        <View key={item.player.membershipId} style={styles.card}>
          <View style={styles.playerRow}>
            <View style={styles.avatar}>
              <Text style={styles.initials}>
                {item.player.firstName.charAt(0)}
                {item.player.lastName.charAt(0)}
              </Text>
            </View>

            <View style={styles.playerDetails}>
              <Text style={styles.playerName}>
                {item.player.firstName} {item.player.lastName}
              </Text>

              <Text
                style={[
                  styles.statusText,
                  {
                    color: item.requiresReconfirmation
                      ? "#D97706"
                      : getStatusColour(item.status),
                  },
                ]}
              >
                {item.requiresReconfirmation
                  ? "Reconfirmation required"
                  : statusLabels[item.status]}
              </Text>
            </View>
          </View>

          {Boolean(item.response?.notes) && item.response && (
            <Text style={styles.description}>
              {item.requiresReconfirmation
                ? "Previous response note: "
                : "Note: "}
              {item.response.notes}
            </Text>
          )}

          {item.response && (
            <Text style={styles.smallText}>
              {item.requiresReconfirmation
                ? "Previous response: "
                : "Last response: "}
              {new Date(item.response.respondedAt).toLocaleString("en-GB")}
            </Text>
          )}
        </View>
      ))}

      <ActionButton
        label="Return"
        onPress={() => router.back()}
        variant="neutral"
      />
    </ScrollView>
  );
}

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },

    container: {
      width: "100%",
      maxWidth: layout.screenMaxWidth,
      alignSelf: "center",
      padding: spacing.xl,
      paddingBottom: spacing.xxxl,
      gap: spacing.lg,
    },

    title: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
    },

    sectionTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 22,
    },

    card: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },

    summaryRow: {
      flexDirection: "row",
      flexWrap: "wrap",
    },

    summaryItem: {
      width: "25%",
      alignItems: "center",
      paddingVertical: spacing.md,
    },

    summaryNumber: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
    },

    summaryLabel: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      textAlign: "center",
    },

    filters: {
      gap: spacing.sm,
    },

    playerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
    },

    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },

    initials: {
      fontSize: fontSize.md,
      fontWeight: "bold",
      color: theme.text,
    },

    playerDetails: {
      flex: 1,
      gap: spacing.xs,
    },

    playerName: {
      fontSize: fontSize.md,
      fontWeight: "bold",
      color: theme.text,
    },

    statusText: {
      fontSize: fontSize.sm,
      fontWeight: "600",
    },

    warningText: {
      color: "#D97706",
      fontWeight: "600",
    },

    smallText: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
    },
  });
}


export default function AvailabilityScreen() {
 const {teamId} = useLocalSearchParams<{teamId?: string}>();
 return typeof teamId === "string" && teamId ? <PermanentFootballOperations teamId={teamId} mode="availability" /> : <LegacyAvailabilityScreen />;
}
