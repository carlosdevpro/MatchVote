import { useRouter } from "expo-router";

import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import ClubLogo from "../components/ClubLogo";

import { useClubs } from "../context/ClubContext";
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
    id: "coaches",
    icon: "📋",
    title: "Coaching Staff",
    description: "Manage coaches and assistants.",
  },
  {
    id: "parents",
    icon: "👨‍👩‍👧",
    title: "Parent Membership",
    description: "Manage parents and requests.",
  },
  {
    id: "fixtures",
    icon: "📅",
    title: "Fixtures",
    description: "Manage upcoming matches.",
  },
  {
    id: "availability",
    icon: "✅",
    title: "Availability",
    description: "Track player availability.",
  },
  {
    id: "selection",
    icon: "📝",
    title: "Team Selection",
    description: "Select your matchday squad.",
  },
  {
    id: "voting",
    icon: "🗳️",
    title: "Match Voting",
    description: "Manage player of the match voting.",
  },
  {
    id: "statistics",
    icon: "📊",
    title: "Statistics",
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

  if (!activeTeam) {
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
        <Text style={styles.fixtureIcon}>📅</Text>

        <Text style={styles.cardTitle}>No Upcoming Fixtures</Text>

        <Text style={styles.cardDescription}>
          Your upcoming matches will appear here once fixtures are introduced.
        </Text>

        <ActionButton
          label="Add Fixture"
          onPress={() => {}}
          variant="primary"
          clubId={clubId}
          disabled
        />
      </View>

      {/* ==================================
          TEAM MANAGEMENT FEATURES
          ================================== */}

      <Text style={styles.sectionTitle}>Team Management</Text>

      <Text style={styles.sectionDescription}>
        Manage your squad, fixtures, memberships and matchday activities.
      </Text>

      <View style={styles.managementGrid}>
        {managementFeatures.map((feature) => {
          // Determine whether this management
          // feature is currently available.
          const isAvailable =
            feature.id === "settings" || feature.id === "players";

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
