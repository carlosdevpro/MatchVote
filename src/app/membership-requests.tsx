import { useRouter } from "expo-router";

import { ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import ClubLogo from "../components/ClubLogo";

import { useClubs } from "../context/ClubContext";
import { usePlayers } from "../context/PlayerContext";

import { useAppTheme } from "../hooks/useAppTheme";

import { getPlayerFullName } from "../lib/players";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

// ==========================================
// MEMBERSHIP REQUESTS SCREEN
// ==========================================

export default function MembershipRequestsScreen() {
  const router = useRouter();

  const { activeClub, activeTeam } = useClubs();

  const { activeTeamPendingPlayers } = usePlayers();

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  const pendingCount = activeTeamPendingPlayers.length;

  // ========================================
  // NO SELECTED TEAM
  // ========================================

  if (!activeTeam) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>No Team Selected</Text>

        <Text style={styles.subtitle}>
          Select a team before managing membership requests.
        </Text>

        <ActionButton
          label="Return to Club Dashboard"
          onPress={() => router.dismissTo("/club-dashboard")}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ========================================
  // RENDER SCREEN
  // ========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* TEAM BRANDING */}

      <View style={styles.header}>
        <ClubLogo clubId={clubId} clubName={activeClub?.name} size={80} />

        <Text style={styles.title}>Membership Requests</Text>

        <Text style={styles.teamName}>{activeTeam.name}</Text>

        <Text style={styles.subtitle}>{activeTeam.season}</Text>
      </View>

      {/* PENDING MEMBERSHIP COUNT */}

      <View style={styles.card}>
        <Text style={styles.statNumber}>{pendingCount}</Text>

        <Text style={styles.subtitle}>
          {pendingCount === 1
            ? "Pending Membership Request"
            : "Pending Membership Requests"}
        </Text>
      </View>

      {/* MEMBERSHIP APPROVAL INFORMATION */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Pending Approval</Text>

        <Text style={styles.subtitle}>
          Review membership requests before allowing existing players to join
          your team.
        </Text>
      </View>

      {/* PENDING MEMBERSHIP REQUESTS */}

      {pendingCount === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyIcon}>👥</Text>

          <Text style={styles.sectionTitle}>No Pending Requests</Text>

          <Text style={styles.subtitle}>
            New membership requests will appear here.
          </Text>
        </View>
      ) : (
        activeTeamPendingPlayers.map((player) => (
          <View key={player.membershipId} style={styles.requestCard}>
            <Text style={styles.playerName}>{getPlayerFullName(player)}</Text>

            <Text style={styles.subtitle}>{player.registrationNumber}</Text>

            <View style={styles.separator} />

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Shirt number</Text>

              <Text style={styles.detailValue}>
                {player.shirtNumber ?? "Not specified"}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Preferred position</Text>

              <Text style={styles.detailValue}>
                {player.preferredPosition
                  ? player.preferredPosition.charAt(0).toUpperCase() +
                    player.preferredPosition.slice(1)
                  : "Not specified"}
              </Text>
            </View>

            <View style={styles.separator} />

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Membership status</Text>

              <Text style={styles.pendingStatus}>Pending Approval</Text>
            </View>
          </View>
        ))
      )}

      {/* RETURN TO PLAYERS */}

      <View style={styles.footerSection}>
        <ActionButton
          label="Return to Players"
          onPress={() => router.dismissTo("/manage-players")}
          variant="neutral"
          clubId={clubId}
        />

        <Text style={styles.footer}>MatchVote Development Version</Text>
      </View>
    </ScrollView>
  );
}

// ==========================================
// DYNAMIC SCREEN STYLES
// ==========================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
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
      paddingBottom: spacing.xxxl,
      gap: spacing.lg,
    },

    header: {
      alignItems: "center",
      gap: spacing.sm,
      marginBottom: spacing.md,
    },

    title: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },

    teamName: {
      fontSize: fontSize.lg,
      fontWeight: "600",
      color: theme.text,
      textAlign: "center",
    },

    subtitle: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      textAlign: "center",
      lineHeight: 22,
    },

    card: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.xl,
      alignItems: "center",
      gap: spacing.sm,
    },

    statNumber: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
    },

    sectionTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },

    requestCard: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },

    playerName: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },

    separator: {
      height: 1,
      backgroundColor: theme.border,
    },

    detailRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: spacing.md,
    },

    detailLabel: {
      flex: 1,
      fontSize: fontSize.sm,
      color: theme.secondaryText,
    },

    detailValue: {
      flexShrink: 1,
      fontSize: fontSize.sm,
      fontWeight: "600",
      color: theme.text,
      textAlign: "right",
    },

    pendingStatus: {
      flexShrink: 1,
      fontSize: fontSize.sm,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "right",
    },

    emptyIcon: {
      fontSize: 42,
    },

    footerSection: {
      marginTop: spacing.lg,
      gap: spacing.lg,
    },

    footer: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      textAlign: "center",
    },
  });
}
