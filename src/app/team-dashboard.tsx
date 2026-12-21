import { useRouter } from "expo-router";

import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import ClubLogo from "../components/ClubLogo";

import { useClubs } from "../context/ClubContext";
import { useFixtures } from "../context/FixtureContext";
import { useTeamEvents } from "../context/TeamEventContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import type { FixtureAvailabilitySummary } from "../types";
import { usePlayers } from "../context/PlayerContext";
import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

// ==========================================
// TEAM MANAGEMENT FEATURES
// ==========================================

// These features will be activated individually
// as we develop their management screens.

const managementFeatures = [
  {
    id: "players",
    icon: "👥",
    title: "Manage Players",
    description: "Register and manage your squad.",
  },
  {
    id: "calendar",
    icon: "🗓️",
    title: "Team Calendar",
    description: "View fixtures, training and team events.",
  },
  {
    id: "fixtures",
    icon: "⚽",
    title: "Fixtures",
    description: "Manage matches, squads and live reporting.",
  },
  {
    id: "availability",
    icon: "✅",
    title: "Availability",
    description: "Track responses and send reminders.",
  },
  {
    id: "voting",
    icon: "🗳️",
    title: "Voting Leaderboard",
    description: "Track every published season vote.",
  },
  {
    id: "statistics",
    icon: "📊",
    title: "Season Statistics",
    description: "View player and team performance.",
  },
  {
    id: "awards",
    icon: "🏆",
    title: "Season Awards",
    description: "Review achievements and awards.",
  },
  {
    id: "settings",
    icon: "⚙️",
    title: "Team Settings",
    description: "Manage your team information.",
  },
];

// ==========================================
// TEAM DASHBOARD SCREEN
// ==========================================

export default function TeamDashboardScreen() {
  const router = useRouter();

  // ========================================
  // CLUB AND TEAM CONTEXT
  // ========================================

  // Retrieve the currently selected team
  // and its associated club.

  const { activeClub, activeTeam, clearActiveTeam } = useClubs();

  // Access the live player count from Player Context.
  const { getTeamPlayerCount } = usePlayers();
  const { activeTeamFixtures, getFixtureSummary } = useFixtures();
  const { activeTeamEvents, getEventSummary } = useTeamEvents();
  const { activePlayerAccount } = usePlayerAccounts();

  // Calculate the number of active players in this team.
  const playerCount = activeTeam ? getTeamPlayerCount(activeTeam.id) : 0;

  // ========================================
  // INHERITED CLUB BRANDING
  // ========================================

  // Teams automatically inherit their
  // parent club's branding.
  //
  // Independent teams use MatchVote's
  // default platform branding.

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  // ========================================
  // NAVIGATION
  // ========================================

  function handleReturnToDashboard() {
    clearActiveTeam();

    router.replace("/club-dashboard");
  }

  function handleReturnHome() {
    clearActiveTeam();

    router.replace("/");
  }

  // ========================================
  // NO TEAM SELECTED
  // ========================================

  // Protect the dashboard from being accessed
  // without a valid active team.
  //
  // This can happen after refreshing the browser
  // while we are using temporary Context storage.

  if (!activeTeam || activePlayerAccount || !__DEV__ || activeTeam.status !== "active") {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.emptyIcon}>⚽</Text>

        <Text style={styles.pageTitle}>No Team Selected</Text>

        <Text style={styles.subtitle}>
          Please select a team before accessing the team management dashboard.
        </Text>

        <ActionButton
          label="Return to Club Dashboard"
          onPress={handleReturnToDashboard}
          variant="primary"
        />

        <ActionButton
          label="Return Home"
          onPress={handleReturnHome}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ========================================
  // TEAM INFORMATION
  // ========================================

  const teamName = `${activeTeam.ageGroup} ${activeTeam.name}`;

  const clubName = activeClub?.name ?? "Independent Team";

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const nextFixture = activeTeamFixtures
    .filter((item) => item.status === "scheduled" && item.date >= today)
    .sort((a, b) => `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`))[0];
  const upcomingEvents = activeTeamEvents
    .filter((item) => item.status === "scheduled" && item.endDate >= today)
    .sort((a, b) => `${a.date}T${a.startTime ?? "00:00"}`.localeCompare(`${b.date}T${b.startTime ?? "00:00"}`))
    .slice(0, 3);

  function formatDate(date: string) {
    return new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
  }

  function renderAvailability(summary: FixtureAvailabilitySummary) {
    const items = [
      { label: "Available", value: summary.available, colour: theme.success },
      { label: "Unavailable", value: summary.unavailable, colour: "#DC2626" },
      { label: "Unsure", value: summary.unsure, colour: "#D97706" },
      { label: "Awaiting", value: summary.awaitingResponse, colour: theme.secondaryText },
    ];
    return (
      <View style={styles.dashboardSummary}>
        {items.map((item) => (
          <View key={item.label} style={styles.dashboardSummaryItem}>
            <Text style={[styles.statNumber, { color: item.colour }]}>{item.value}</Text>
            <Text style={styles.statLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
    );
  }


  // ========================================
  // TEMPORARY TEAM STATISTICS
  // ========================================

  // These values will be replaced with real
  // calculated statistics when we introduce
  // players, coaches and parent memberships.

  const statistics = [
    {
      label: "Players",
      value: playerCount,
    },
    {
      label: "Coaches",
      value: 0,
    },
    {
      label: "Parents",
      value: 0,
    },
  ];

  // ========================================
  // DASHBOARD CONTENT
  // ========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* ==================================
          TEAM IDENTITY AND BRANDING
          ================================== */}

      <View style={styles.branding}>
        <ClubLogo
          clubId={clubId}
          clubName={clubName}
          size={85}
          style={{
            marginBottom: spacing.lg,
          }}
        />

        <Text style={styles.teamTitle}>{teamName}</Text>

        <Text style={styles.clubName}>{clubName}</Text>

        <Text style={styles.season}>Season {activeTeam.season}</Text>

        <View style={styles.roleBadge}>
          <Text style={styles.roleText}>Team Administrator — Demo</Text>
        </View>
      </View>

      {/* ==================================
          TEAM STATISTICS
          ================================== */}

      <View style={styles.statsRow}>
        {statistics.map((statistic) => (
          <View key={statistic.label} style={styles.statCard}>
            <Text style={styles.statNumber}>{statistic.value}</Text>

            <Text style={styles.statLabel}>{statistic.label}</Text>
          </View>
        ))}
      </View>

      {/* ==================================
          NEXT FIXTURE
          ================================== */}

      <Text style={styles.sectionTitle}>Next Fixture</Text>

      <View style={styles.fixtureCard}>
        {nextFixture ? (
          <>
            <Text style={styles.cardTitle}>{activeTeam.name} vs {nextFixture.opposition}</Text>
            <Text style={styles.cardDescription}>
              {formatDate(nextFixture.date)} · {nextFixture.location === "home" ? "Home" : nextFixture.location === "away" ? "Away" : "Neutral"}
            </Text>
            <Text style={styles.cardDescription}>Kick-off: {nextFixture.startTime}{nextFixture.arrivalTime ? ` · Meet: ${nextFixture.arrivalTime}` : ""}</Text>
            <Text style={styles.cardDescription}>{nextFixture.venue || "Venue to be confirmed"}</Text>
            <Text style={styles.cardTitle}>Player Availability</Text>
            {renderAvailability(getFixtureSummary(nextFixture.id))}
            <ActionButton label="View Player Availability" onPress={() => router.push({ pathname: "/availability", params: { fixtureId: nextFixture.id } })} variant="primary" clubId={clubId} />
          </>
        ) : (
          <>
            <Text style={styles.fixtureIcon}>📅</Text>
            <Text style={styles.cardTitle}>No Upcoming Fixtures</Text>
            <Text style={styles.cardDescription}>Create and manage your upcoming team fixtures.</Text>
          </>
        )}
        <ActionButton label="Manage Fixtures" onPress={() => router.push("/fixtures")} variant="neutral" clubId={clubId} />
      </View>

      <Text style={styles.sectionTitle}>Upcoming Events</Text>
      {upcomingEvents.length === 0 ? (
        <View style={styles.fixtureCard}>
          <Text style={styles.cardDescription}>No upcoming team events.</Text>
        </View>
      ) : upcomingEvents.map((event) => (
        <View key={event.id} style={styles.fixtureCard}>
          <Text style={styles.cardTitle}>{event.title}</Text>
          <Text style={styles.cardDescription}>{formatDate(event.date)}{event.endDate !== event.date ? ` – ${formatDate(event.endDate)}` : ""}</Text>
          <Text style={styles.cardDescription}>{event.timeMode === "all_day" ? "All day" : event.timeMode === "to_be_confirmed" ? "Time to be confirmed" : event.startTime ?? "Time to be confirmed"}</Text>
          <Text style={styles.cardDescription}>{event.venue || "Venue to be confirmed"}</Text>
          {event.requiresAvailability ? (
            <>
              {renderAvailability(getEventSummary(event.id))}
              <ActionButton label="View Player Availability" onPress={() => router.push({ pathname: "/event-availability", params: { eventId: event.id } })} variant="primary" clubId={clubId} />
            </>
          ) : <Text style={styles.cardDescription}>Availability not required</Text>}
        </View>
      ))}
      <ActionButton label="View Team Calendar" onPress={() => router.push("/team-calendar")} variant="primary" clubId={clubId} />

      {/* ==================================
          TEAM MANAGEMENT FEATURES
          ================================== */}

      <Text style={styles.sectionTitle}>Team Management</Text>

      <Text style={styles.sectionDescription}>
        Manage your squad, fixtures and matchday activities.
      </Text>

      {[{ title: null, ids: ["players", "calendar", "fixtures", "availability"] }, { title: "Season Performance", ids: ["voting", "statistics", "awards"] }, { title: "Settings", ids: ["settings"] }].map(group => (
        <View key={group.title ?? "management"}>
          {group.title && <Text style={styles.sectionTitle}>{group.title}</Text>}
      <View style={styles.managementGrid}>
        {managementFeatures.filter(feature => group.ids.includes(feature.id)).map((feature) => {
          // Determine whether this management
          // feature is currently available.
          const isAvailable =
            feature.id === "settings" ||
            feature.id === "players" ||
            feature.id === "calendar" ||
            feature.id === "fixtures" ||
            feature.id === "availability" ||
            feature.id === "statistics" || feature.id === "voting" || feature.id === "awards";

          return (
            <Pressable
              key={feature.id}
              accessibilityRole="button"
              accessibilityLabel={feature.title}
              accessibilityState={{
                disabled: !isAvailable,
              }}
              disabled={!isAvailable}
              onPress={() => {
                // Navigate to the appropriate
                // management screen.
                switch (feature.id) {
                  case "settings":
                    router.push("/team-settings");
                    break;

                  case "players":
                    router.push("/manage-players");
                    break;
                  case "calendar":
                    router.push("/team-calendar");
                    break;
                  case "fixtures":
                    router.push("/fixtures");
                    break;

                  case "voting":
                    router.push("/voting-leaderboard");
                    break;
                  case "awards":
                    router.push("/season-awards");
                    break;
                  case "statistics":
                    router.push("/team-statistics");
                    break;

                  case "availability":
                    router.push("/availability");
                    break;
                }
              }}
              style={({ pressed }) => [
                styles.featureCard,

                // Highlight available features.
                isAvailable && styles.availableFeatureCard,

                // Provide visual feedback when pressed.
                pressed && styles.pressedFeatureCard,
              ]}
            >
              <Text style={styles.featureIcon}>{feature.icon}</Text>

              <Text style={styles.featureTitle}>{feature.title}</Text>

              <Text style={styles.featureDescription}>
                {feature.description}
              </Text>

              {isAvailable ? (
                <View style={styles.availableFeatureBadge}>
                  <Text style={styles.availableFeatureText}>Open →</Text>
                </View>
              ) : (
                <View style={styles.comingSoonBadge}>
                  <Text style={styles.comingSoonText}>Coming Soon</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
        </View>
      ))}

      {/* ==================================
          TEAM INFORMATION
          ================================== */}

      <Text style={styles.sectionTitle}>Team Information</Text>

      <View style={styles.card}>
        <Text style={styles.detailLabel}>Team reference</Text>

        <Text style={styles.detailValue} selectable>
          {activeTeam.id}
        </Text>

        <View style={styles.separator} />

        <Text style={styles.detailLabel}>Age group</Text>

        <Text style={styles.detailValue}>{activeTeam.ageGroup}</Text>

        <View style={styles.separator} />

        <Text style={styles.detailLabel}>Football season</Text>

        <Text style={styles.detailValue}>{activeTeam.season}</Text>

        <View style={styles.separator} />

        <Text style={styles.detailLabel}>Team status</Text>

        <View style={styles.activeBadge}>
          <Text style={styles.activeBadgeText}>Active</Text>
        </View>
      </View>

      {/* ==================================
          TEAM JOINING CODE
          ================================== */}

      <View style={styles.joiningCodeCard}>
        <Text style={styles.joiningCodeLabel}>Team Joining Code</Text>

        <Text style={styles.joiningCode} selectable>
          {activeTeam.joiningCode}
        </Text>

        <Text style={styles.joiningCodeDescription}>
          Parents will use this code to request membership of your team.
        </Text>
      </View>

      {/* ==================================
          DEVELOPMENT NOTICE
          ================================== */}

      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          Development mode: team information is stored temporarily in React
          Context. Management features, account permissions and permanent
          storage will be introduced in future development steps.
        </Text>
      </View>

      {/* ==================================
          NAVIGATION BUTTONS
          ================================== */}

      <ActionButton
        label="Return to Club Dashboard"
        onPress={handleReturnToDashboard}
        variant="primary"
        clubId={clubId}
      />

      <ActionButton
        label="Return Home"
        onPress={handleReturnHome}
        variant="neutral"
      />

      <Text style={styles.footer}>MatchVote Development Version</Text>
    </ScrollView>
  );
}

// ==========================================
// DYNAMIC TEAM DASHBOARD STYLING
// ==========================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    // ======================================
    // GENERAL SCREEN
    // ======================================

    screen: {
      flex: 1,

      backgroundColor: theme.background,
    },

    container: {
      flexGrow: 1,

      width: "100%",

      maxWidth: layout.screenMaxWidth,

      alignSelf: "center",

      padding: spacing.xl,

      paddingTop: spacing.xxl,

      paddingBottom: spacing.xxxl,
    },

    emptyIcon: {
      fontSize: 60,

      textAlign: "center",

      marginBottom: spacing.lg,
    },

    pageTitle: {
      fontSize: fontSize.xxl,

      fontWeight: "bold",

      color: theme.text,

      textAlign: "center",

      marginBottom: spacing.md,
    },

    subtitle: {
      fontSize: fontSize.md,

      color: theme.secondaryText,

      textAlign: "center",

      lineHeight: 24,

      marginBottom: spacing.xl,
    },

    // ======================================
    // TEAM BRANDING
    // ======================================

    branding: {
      backgroundColor: theme.primary,

      borderRadius: radius.xl,

      padding: spacing.xl,

      alignItems: "center",

      marginBottom: spacing.xl,

      borderWidth: 1,

      borderColor: theme.border,
    },

    teamTitle: {
      fontSize: fontSize.xxl,

      fontWeight: "bold",

      color: theme.onPrimary,

      textAlign: "center",

      marginBottom: spacing.sm,
    },

    clubName: {
      fontSize: fontSize.lg,

      fontWeight: "600",

      color: theme.onPrimary,

      textAlign: "center",

      marginBottom: spacing.sm,
    },

    season: {
      fontSize: fontSize.sm,

      color: theme.onPrimary,

      marginBottom: spacing.lg,
    },

    roleBadge: {
      backgroundColor: theme.secondary,

      paddingHorizontal: spacing.lg,

      paddingVertical: spacing.sm,

      borderRadius: radius.full,
    },

    roleText: {
      fontSize: fontSize.xs,

      fontWeight: "600",

      color: theme.onSecondary,

      textAlign: "center",
    },

    // ======================================
    // TEAM STATISTICS
    // ======================================

    statsRow: {
      flexDirection: "row",

      gap: spacing.sm,

      marginBottom: spacing.lg,
    },

    statCard: {
      flex: 1,

      backgroundColor: theme.surface,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: radius.lg,

      paddingVertical: spacing.xl,

      paddingHorizontal: spacing.sm,

      alignItems: "center",
    },

    statNumber: {
      fontSize: fontSize.xxl,

      fontWeight: "bold",

      color: theme.text,

      marginBottom: spacing.xs,
    },

    statLabel: {
      fontSize: fontSize.xs,

      color: theme.secondaryText,

      textAlign: "center",
    },

    // ======================================
    // SECTION HEADINGS
    // ======================================

    sectionTitle: {
      fontSize: fontSize.xl,

      fontWeight: "bold",

      color: theme.text,

      marginTop: spacing.xl,

      marginBottom: spacing.md,
    },

    sectionDescription: {
      fontSize: fontSize.sm,

      color: theme.secondaryText,

      lineHeight: 22,

      marginBottom: spacing.lg,
    },

    // ======================================
    // NEXT FIXTURE CARD
    // ======================================

    dashboardSummary: {
      flexDirection: "row",
      marginBottom: spacing.lg,
    },
    dashboardSummaryItem: {
      flex: 1,
      alignItems: "center",
    },
    fixtureCard: {
      backgroundColor: theme.surface,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: radius.lg,

      padding: spacing.xl,

      marginBottom: spacing.md,
    },

    fixtureIcon: {
      fontSize: 42,

      textAlign: "center",

      marginBottom: spacing.md,
    },

    cardTitle: {
      fontSize: fontSize.lg,

      fontWeight: "bold",

      color: theme.text,

      textAlign: "center",

      marginBottom: spacing.sm,
    },

    cardDescription: {
      fontSize: fontSize.sm,

      color: theme.secondaryText,

      textAlign: "center",

      lineHeight: 22,

      marginBottom: spacing.lg,
    },

    // ======================================
    // TEAM MANAGEMENT GRID
    // ======================================

    managementGrid: {
      flexDirection: "row",

      flexWrap: "wrap",

      justifyContent: "space-between",

      rowGap: spacing.md,

      marginBottom: spacing.lg,
    },

    featureCard: {
      width: "48%",

      minHeight: 190,

      backgroundColor: theme.surface,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: radius.lg,

      padding: spacing.md,

      alignItems: "center",
    },

    // Styling for available management features.
    availableFeatureCard: {
      borderColor: theme.primary,
    },

    // Visual feedback when a tile is pressed.
    pressedFeatureCard: {
      opacity: 0.75,
    },

    // Available feature navigation badge.
    availableFeatureBadge: {
      backgroundColor: theme.primary,
      borderRadius: radius.full,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },

    availableFeatureText: {
      fontSize: fontSize.xs,
      color: theme.onPrimary,
      fontWeight: "bold",
    },

    featureIcon: {
      fontSize: 34,

      marginBottom: spacing.md,
    },

    featureTitle: {
      fontSize: fontSize.md,

      fontWeight: "bold",

      color: theme.text,

      textAlign: "center",

      marginBottom: spacing.sm,
    },

    featureDescription: {
      flex: 1,

      fontSize: fontSize.xs,

      color: theme.secondaryText,

      textAlign: "center",

      lineHeight: 18,

      marginBottom: spacing.md,
    },

    comingSoonBadge: {
      backgroundColor: theme.surfaceSecondary,

      borderRadius: radius.full,

      paddingHorizontal: spacing.sm,

      paddingVertical: spacing.xs,
    },

    comingSoonText: {
      fontSize: fontSize.xs,

      color: theme.secondaryText,

      fontWeight: "600",
    },

    // ======================================
    // TEAM INFORMATION
    // ======================================

    card: {
      backgroundColor: theme.surface,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: radius.lg,

      padding: spacing.xl,

      marginBottom: spacing.xl,
    },

    detailLabel: {
      fontSize: fontSize.sm,

      color: theme.secondaryText,

      marginBottom: spacing.sm,
    },

    detailValue: {
      fontSize: fontSize.md,

      fontWeight: "600",

      color: theme.text,
    },

    separator: {
      height: 1,

      backgroundColor: theme.border,

      marginVertical: spacing.lg,
    },

    activeBadge: {
      backgroundColor: theme.successBackground,

      borderRadius: radius.full,

      paddingHorizontal: spacing.md,

      paddingVertical: spacing.sm,

      alignSelf: "flex-start",
    },

    activeBadgeText: {
      fontSize: fontSize.sm,

      fontWeight: "bold",

      color: theme.success,
    },

    // ======================================
    // TEAM JOINING CODE
    // ======================================

    joiningCodeCard: {
      backgroundColor: theme.secondary,

      borderRadius: radius.lg,

      padding: spacing.xl,

      alignItems: "center",

      marginBottom: spacing.xl,
    },

    joiningCodeLabel: {
      fontSize: fontSize.md,

      fontWeight: "600",

      color: theme.onSecondary,

      marginBottom: spacing.lg,
    },

    joiningCode: {
      fontSize: fontSize.display,

      fontWeight: "bold",

      color: theme.onSecondary,

      letterSpacing: 4,

      textAlign: "center",

      marginBottom: spacing.lg,
    },

    joiningCodeDescription: {
      fontSize: fontSize.sm,

      color: theme.onSecondary,

      textAlign: "center",

      lineHeight: 22,
    },

    // ======================================
    // DEVELOPMENT NOTICE
    // ======================================

    notice: {
      backgroundColor: theme.surfaceSecondary,

      borderRadius: radius.md,

      padding: spacing.lg,

      marginBottom: spacing.lg,
    },

    noticeText: {
      fontSize: fontSize.xs,

      color: theme.secondaryText,

      lineHeight: 21,
    },

    footer: {
      fontSize: fontSize.xs,

      color: theme.secondaryText,

      textAlign: "center",

      marginTop: spacing.xxl,
    },
  });
}
