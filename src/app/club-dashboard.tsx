import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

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
// CLUB DASHBOARD SCREEN
// ==========================================

export default function ClubDashboardScreen() {
  const router = useRouter();

  // Retrieve club and team information
  // from our global Club Context.

  const {
    activeClub,
    clubs,
    selectClub,
    activeClubTeams,
    selectTeam,
    restoreTeam,
  } = useClubs();

  // Track which team is awaiting restoration confirmation.
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  // Store restoration feedback.
  const [restoreError, setRestoreError] = useState("");

  // ========================================
  // INDIVIDUAL CLUB THEME
  // ========================================

  // Retrieve the active club's branding.
  // If no club is selected, use MatchVote's
  // default platform colours.

  // Access live player counts.
  const { getClubPlayerCount, getTeamPlayerCount } = usePlayers();

  // Calculate the total active players within the club.
  const clubPlayerCount = activeClub ? getClubPlayerCount(activeClub.id) : 0;

  const { theme } = useAppTheme(activeClub?.id);

  const styles = createStyles(theme);

  // ========================================
  // TEAM STATISTICS
  // ========================================

  const activeTeams = activeClubTeams.filter(
    (team) => team.status === "active",
  );

  const archivedTeams = activeClubTeams.filter(
    (team) => team.status === "archived",
  );

  // ========================================
  // NAVIGATION
  // ========================================

  // Restore an archived team without changing
  // its permanent reference or joining code.
  function handleRestoreTeam(teamId: string) {
    setRestoreError("");

    try {
      restoreTeam(teamId);

      setConfirmRestoreId(null);
    } catch (error) {
      setRestoreError(
        error instanceof Error ? error.message : "Unable to restore this team.",
      );
    }
  }

  function handleCreateClub() {
    router.push("/create-club");
  }

  function handleCreateTeam() {
    router.push("/create-team");
  }

  function handleReturnHome() {
    router.replace("/");
  }

  // ========================================
  // NO CLUB SELECTED
  // ========================================

  if (!activeClub) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.icon}>⚽</Text>

        <Text style={styles.title}>No Club Selected</Text>

        <Text style={styles.subtitle}>
          Create a club or select an existing club to access your dashboard.
        </Text>

        {/* EXISTING CLUBS */}

        {clubs.map((club) => (
          <View key={club.id} style={styles.clubSelectionRow}>
            <ClubLogo clubId={club.id} clubName={club.name} size={48} />

            <View style={styles.clubSelectionButton}>
              <ActionButton
                label={club.name}
                onPress={() => selectClub(club.id)}
                variant="neutral"
              />
            </View>
          </View>
        ))}

        <ActionButton
          label="Create a Club"
          onPress={handleCreateClub}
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
  // CLUB DASHBOARD
  // ========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* ==================================
          CLUB IDENTITY
          ================================== */}

      <View style={styles.branding}>
        <ClubLogo
          clubId={activeClub.id}
          clubName={activeClub.name}
          size={85}
          style={{ marginBottom: spacing.lg }}
        />

        <Text style={styles.clubTitle}>{activeClub.name}</Text>

        <Text style={styles.clubReference}>{activeClub.id}</Text>

        <Text style={styles.clubLocation}>
          {[activeClub.town, activeClub.country].filter(Boolean).join(", ")}
        </Text>

        <View style={styles.roleBadge}>
          <Text style={styles.roleText}>Club Administrator — Demo</Text>
        </View>
      </View>

      {/* ==================================
          CLUB STATISTICS
          ================================== */}

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{activeTeams.length}</Text>

          <Text style={styles.statLabel}>Teams</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{clubPlayerCount}</Text>
          <Text style={styles.statLabel}>Players</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>0</Text>

          <Text style={styles.statLabel}>Members</Text>
        </View>
      </View>

      {/* ==================================
          ACTIVE FOOTBALL TEAMS
          ================================== */}

      <Text style={styles.sectionTitle}>Your Teams</Text>

      {activeTeams.length === 0 ? (
        // Display this card if the club
        // does not have any active teams.

        <View style={styles.card}>
          <Text style={styles.emptyIcon}>👥</Text>

          <Text style={styles.cardTitle}>No Teams Yet</Text>

          <Text style={styles.cardText}>
            Create your first team to start adding players, managers and
            parents.
          </Text>

          <ActionButton
            label="Create Your First Team"
            onPress={handleCreateTeam}
            variant="primary"
            clubId={activeClub.id}
          />
        </View>
      ) : (
        // Display all active teams.

        <View>
          {activeTeams.map((team) => (
            <View key={team.id} style={styles.teamCard}>
              {/* TEAM IDENTITY */}

              <View style={styles.teamHeader}>
                <View style={styles.teamIdentity}>
                  <ClubLogo
                    clubId={activeClub.id}
                    clubName={activeClub.name}
                    size={42}
                  />

                  <View style={styles.teamNameContainer}>
                    <Text style={styles.teamName}>{team.name}</Text>

                    <Text style={styles.teamSeason}>
                      {team.ageGroup} · Season {team.season}
                    </Text>
                  </View>
                </View>

                {/* ACTIVE STATUS */}

                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>Active</Text>
                </View>
              </View>

              <View style={styles.separator} />

              {/* TEAM REFERENCE */}

              <Text style={styles.detailLabel}>Team reference</Text>

              <Text style={styles.detailValue} selectable>
                {team.id}
              </Text>

              {/* TEAM JOINING CODE */}

              <Text style={styles.detailLabel}>Team joining code</Text>

              <View style={styles.joiningCodeContainer}>
                <Text style={styles.joiningCode} selectable>
                  {team.joiningCode}
                </Text>
              </View>

              {/* TEAM STATISTICS */}

              <View style={styles.teamStatsRow}>
                <View style={styles.teamStat}>
                  <Text style={styles.teamStatNumber}>
                    {getTeamPlayerCount(team.id)}
                  </Text>

                  <Text style={styles.statLabel}>Players</Text>
                </View>

                <View style={styles.teamStat}>
                  <Text style={styles.teamStatNumber}>0</Text>

                  <Text style={styles.statLabel}>Managers</Text>
                </View>

                <View style={styles.teamStat}>
                  <Text style={styles.teamStatNumber}>0</Text>

                  <Text style={styles.statLabel}>Parents</Text>
                </View>
              </View>

              {/* TEAM MANAGEMENT
                  Enabled in a future step. */}

              <ActionButton
                label="Manage Team"
                onPress={() => {
                  selectTeam(team.id);
                  router.push("/team-dashboard");
                }}
                variant="secondary"
                clubId={activeClub.id}
              />
            </View>
          ))}

          {/* REGISTER ADDITIONAL TEAMS */}

          <ActionButton
            label="+ Create Another Team"
            onPress={handleCreateTeam}
            variant="primary"
            clubId={activeClub.id}
          />
        </View>
      )}

      {/* ==================================
          ARCHIVED TEAMS
          ================================== */}

      {archivedTeams.length > 0 && (
        <View>
          <Text style={styles.sectionTitle}>
            Archived Teams ({archivedTeams.length})
          </Text>

          {archivedTeams.map((team) => (
            <View key={team.id} style={styles.card}>
              <Text style={styles.teamName}>{team.name}</Text>

              <Text style={styles.teamSeason}>
                {team.ageGroup} · Season {team.season}
              </Text>

              <Text style={styles.archivedText}>Archived</Text>

              <View style={styles.separator} />

              {/* PERMANENT TEAM REFERENCE */}

              <Text style={styles.detailLabel}>Permanent team reference</Text>

              <Text style={styles.detailValue} selectable>
                {team.id}
              </Text>

              {/* EXISTING JOINING CODE */}

              <Text style={styles.detailLabel}>Team joining code</Text>

              <View style={styles.joiningCodeContainer}>
                <Text style={styles.joiningCode} selectable>
                  {team.joiningCode}
                </Text>
              </View>

              {/* RESTORATION CONFIRMATION */}

              {confirmRestoreId === team.id ? (
                <View>
                  <Text style={styles.cardTitle}>Restore this team?</Text>

                  <Text style={styles.cardText}>
                    This team will become active again. Its original reference,
                    joining code and team information will be retained.
                  </Text>

                  {restoreError !== "" && (
                    <Text
                      style={{
                        color: theme.danger,
                        marginBottom: spacing.md,
                      }}
                    >
                      {restoreError}
                    </Text>
                  )}

                  <ActionButton
                    label="Confirm Restore"
                    onPress={() => handleRestoreTeam(team.id)}
                    variant="success"
                  />

                  <ActionButton
                    label="Cancel"
                    onPress={() => {
                      setConfirmRestoreId(null);
                      setRestoreError("");
                    }}
                    variant="neutral"
                  />
                </View>
              ) : (
                <ActionButton
                  label="Restore Team"
                  onPress={() => {
                    setRestoreError("");
                    setConfirmRestoreId(team.id);
                  }}
                  variant="secondary"
                  clubId={activeClub.id}
                />
              )}
            </View>
          ))}
        </View>
      )}

      {/* ==================================
          CLUB MANAGEMENT
          ================================== */}

      <Text style={styles.sectionTitle}>Club Management</Text>

      <ActionButton
        label="Manage Club Members"
        onPress={() => {}}
        variant="secondary"
        clubId={activeClub.id}
        disabled
      />

      <ActionButton
        label="Membership Requests"
        onPress={() => {}}
        variant="secondary"
        clubId={activeClub.id}
        disabled
      />

      {/* OPEN CLUB SETTINGS */}

      <ActionButton
        label="Club Settings"
        onPress={() => router.push("/club-settings")}
        variant="secondary"
        clubId={activeClub.id}
      />

      {/* ==================================
          SWITCH BETWEEN CLUBS
          ================================== */}

      {clubs.length > 1 && (
        <View style={styles.switchSection}>
          <Text style={styles.sectionTitle}>Switch Club</Text>

          {clubs.map((club) => (
            <View key={club.id} style={styles.clubSelectionRow}>
              <ClubLogo clubId={club.id} clubName={club.name} size={48} />

              <View style={styles.clubSelectionButton}>
                <ActionButton
                  label={
                    club.id === activeClub.id ? `${club.name} ✓` : club.name
                  }
                  onPress={() => selectClub(club.id)}
                  variant={club.id === activeClub.id ? "primary" : "neutral"}
                  clubId={club.id}
                />
              </View>
            </View>
          ))}
        </View>
      )}

      {/* ==================================
          DEVELOPMENT NOTICE
          ================================== */}

      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          Development mode: club and team information is stored temporarily in
          React Context. Permanent storage and account permissions will be
          introduced with our database.
        </Text>
      </View>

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
// DYNAMIC CLUB DASHBOARD STYLING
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

    // ======================================
    // CLUB BRANDING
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

    // Club logos are now rendered by
    // the reusable ClubLogo component.

    icon: {
      fontSize: 60,

      textAlign: "center",

      marginBottom: spacing.lg,
    },

    title: {
      fontSize: fontSize.xxl,

      fontWeight: "bold",

      color: theme.text,

      textAlign: "center",

      marginBottom: spacing.md,
    },

    clubTitle: {
      fontSize: fontSize.xxl,

      fontWeight: "bold",

      color: theme.onPrimary,

      textAlign: "center",

      marginBottom: spacing.md,
    },

    clubReference: {
      fontSize: fontSize.lg,

      fontWeight: "600",

      color: theme.onPrimary,

      textAlign: "center",

      marginBottom: spacing.sm,

      letterSpacing: 1,
    },

    subtitle: {
      fontSize: fontSize.md,

      color: theme.secondaryText,

      textAlign: "center",

      lineHeight: 24,

      marginBottom: spacing.lg,
    },

    clubLocation: {
      fontSize: fontSize.md,

      color: theme.onPrimary,

      textAlign: "center",

      lineHeight: 24,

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
    // CLUB STATISTICS
    // ======================================

    statsRow: {
      flexDirection: "row",

      gap: spacing.sm,

      marginBottom: spacing.xl,
    },

    statCard: {
      flex: 1,

      backgroundColor: theme.surface,

      borderWidth: 1,

      borderColor: theme.border,

      paddingVertical: spacing.xl,

      paddingHorizontal: spacing.sm,

      borderRadius: radius.lg,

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

      marginBottom: spacing.lg,
    },

    // ======================================
    // GENERAL CARDS
    // ======================================

    card: {
      backgroundColor: theme.surface,

      padding: spacing.xl,

      borderRadius: radius.lg,

      marginBottom: spacing.lg,

      borderWidth: 1,

      borderColor: theme.border,
    },

    emptyIcon: {
      fontSize: 40,

      textAlign: "center",

      marginBottom: spacing.md,
    },

    cardTitle: {
      fontSize: fontSize.xl,

      fontWeight: "bold",

      color: theme.text,

      textAlign: "center",

      marginBottom: spacing.md,
    },

    cardText: {
      fontSize: fontSize.md,

      color: theme.secondaryText,

      textAlign: "center",

      lineHeight: 24,

      marginBottom: spacing.md,
    },

    // ======================================
    // TEAM CARDS
    // ======================================

    teamCard: {
      backgroundColor: theme.surface,

      borderRadius: radius.lg,

      padding: spacing.xl,

      marginBottom: spacing.lg,

      borderWidth: 1,

      borderColor: theme.border,
    },

    teamHeader: {
      flexDirection: "row",

      alignItems: "center",

      justifyContent: "space-between",

      gap: spacing.sm,
    },

    teamIdentity: {
      flexDirection: "row",

      alignItems: "center",

      flex: 1,

      gap: spacing.md,
    },

    // Team cards inherit the club logo.

    teamNameContainer: {
      flex: 1,
    },

    teamName: {
      fontSize: fontSize.lg,

      fontWeight: "bold",

      color: theme.text,

      marginBottom: spacing.xs,
    },

    teamSeason: {
      fontSize: fontSize.sm,

      color: theme.secondaryText,
    },

    // ======================================
    // ACTIVE TEAM STATUS
    // ======================================

    // Status colours remain independent
    // of the club's chosen branding.

    activeBadge: {
      backgroundColor: theme.successBackground,

      paddingHorizontal: spacing.md,

      paddingVertical: spacing.sm,

      borderRadius: radius.full,
    },

    activeBadgeText: {
      fontSize: fontSize.xs,

      fontWeight: "bold",

      color: theme.success,
    },

    separator: {
      height: 1,

      backgroundColor: theme.border,

      marginVertical: spacing.lg,
    },

    detailLabel: {
      fontSize: fontSize.xs,

      color: theme.secondaryText,

      marginBottom: spacing.xs,
    },

    detailValue: {
      fontSize: fontSize.md,

      color: theme.text,

      marginBottom: spacing.lg,
    },

    // ======================================
    // TEAM JOINING CODE
    // ======================================

    joiningCodeContainer: {
      backgroundColor: theme.secondary,

      borderRadius: radius.md,

      padding: spacing.lg,

      alignItems: "center",

      marginBottom: spacing.xl,
    },

    joiningCode: {
      fontSize: fontSize.xl,

      fontWeight: "bold",

      color: theme.onSecondary,

      letterSpacing: 3,

      textAlign: "center",
    },

    // ======================================
    // INDIVIDUAL TEAM STATISTICS
    // ======================================

    teamStatsRow: {
      flexDirection: "row",

      gap: spacing.sm,

      marginBottom: spacing.xs,
    },

    teamStat: {
      flex: 1,

      backgroundColor: theme.surfaceSecondary,

      borderRadius: radius.md,

      paddingVertical: spacing.md,

      alignItems: "center",
    },

    teamStatNumber: {
      fontSize: fontSize.xl,

      fontWeight: "bold",

      color: theme.text,

      marginBottom: spacing.xs,
    },

    // ======================================
    // ARCHIVED TEAMS
    // ======================================

    archivedText: {
      color: theme.secondaryText,

      fontSize: fontSize.sm,

      marginTop: spacing.md,
    },

    // ======================================
    // CLUB SWITCHING
    // ======================================

    switchSection: {
      marginTop: spacing.xl,
    },

    clubSelectionRow: {
      flexDirection: "row",

      alignItems: "center",

      gap: spacing.md,

      marginBottom: spacing.sm,
    },

    clubSelectionButton: {
      flex: 1,

      minWidth: 0,
    },

    // ======================================
    // DEVELOPMENT NOTICE
    // ======================================

    notice: {
      backgroundColor: theme.surfaceSecondary,

      borderRadius: radius.md,

      padding: spacing.lg,

      marginTop: spacing.xxl,

      marginBottom: spacing.md,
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
