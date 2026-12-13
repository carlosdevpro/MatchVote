// ==========================================
// MATCHVOTE INDIVIDUAL PLAYER PROFILE
// ==========================================

import { useLocalSearchParams, useRouter } from "expo-router";

import { useState } from "react";

import * as Clipboard from "expo-clipboard";

import { ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";

import { useClubs } from "../context/ClubContext";
import { usePlayers } from "../context/PlayerContext";

import { useAppTheme } from "../hooks/useAppTheme";
import { useLocale } from "../hooks/useLocale";

import { getPlayerFullName } from "../lib/players";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

// ==========================================
// PLAYER PROFILE SCREEN
// ==========================================

export default function PlayerProfileScreen() {
  const router = useRouter();
  // Registration number clipboard feedback.

  const [copyMessage, setCopyMessage] = useState("");

  // Retrieve the permanent player reference
  // passed from the squad management screen.

  const { playerId } = useLocalSearchParams<{
    playerId: string;
  }>();

  const { activeTeam } = useClubs();

  const { getPlayerById } = usePlayers();

  const { t } = useLocale();

  // Inherit the selected club's branding.

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  // Retrieve the selected player.

  const player = typeof playerId === "string" ? getPlayerById(playerId) : null;

  // ========================================
  // VALIDATE PLAYER ACCESS
  // ========================================

  if (!player || !activeTeam || player.teamId !== activeTeam.id) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.sectionTitle}>Player Not Available</Text>

        <Text style={styles.description}>
          The selected player could not be found within the current team.
        </Text>

        <ActionButton
          label={`Return to ${t.squad}`}
          onPress={() => router.dismissTo("/manage-players")}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ========================================
  // PLAYER DISPLAY INFORMATION
  // ========================================

  const fullName = getPlayerFullName(player);

  const initials =
    `${player.firstName.charAt(0)}${player.lastName.charAt(0)}`.toUpperCase();

  const position = player.preferredPosition
    ? player.preferredPosition.charAt(0).toUpperCase() +
      player.preferredPosition.slice(1)
    : "Not specified";

  const isArchived = player.status === "archived";
  // ========================================
  // COPY PLAYER REGISTRATION NUMBER
  // ========================================

  const registrationNumber = player.registrationNumber;

  async function handleCopyRegistrationNumber(): Promise<void> {
    setCopyMessage("");

    try {
      const copied = await Clipboard.setStringAsync(registrationNumber);

      if (!copied) {
        throw new Error("Clipboard unavailable.");
      }

      setCopyMessage("Registration number copied successfully.");
    } catch {
      setCopyMessage(
        "Unable to copy. Please select and copy the number manually.",
      );
    }
  }
  // Future statistics will be retrieved
  // from actual match and season records.

  const statistics = [
    { label: "Appearances", value: "—" },
    { label: "Goals", value: "—" },
    { label: "Assists", value: "—" },
    { label: "Parents' POTM", value: "—" },
    {
      label: `${t.manager}'s POTM`,
      value: "—",
    },
    { label: "Clean Sheets", value: "—" },
  ];

  // ========================================
  // PLAYER PROFILE INTERFACE
  // ========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* PLAYER IDENTITY */}

      <View style={styles.branding}>
        {/* Profile photo placeholder */}

        <View style={styles.avatar}>
          <Text style={styles.initials}>{initials}</Text>
        </View>

        <Text style={styles.playerName}>{fullName}</Text>

        <Text style={styles.teamName}>{activeTeam.name}</Text>

        <Text style={styles.teamDetails}>
          {activeTeam.ageGroup} · Season {activeTeam.season}
        </Text>

        <Text style={styles.playerReference} selectable>
          {player.registrationNumber}
        </Text>

        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: isArchived
                ? theme.warningBackground
                : theme.successBackground,
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              {
                color: isArchived ? theme.warning : theme.success,
              },
            ]}
          >
            {isArchived ? "Archived Player" : "Active Player"}
          </Text>
        </View>
      </View>

      {/* PLAYER INFORMATION */}

      <View style={styles.detailsRow}>
        <View style={styles.detailCard}>
          <Text style={styles.shirtNumber}>{player.shirtNumber ?? "—"}</Text>

          <Text style={styles.detailLabel}>{t.shirtNumber}</Text>
        </View>

        <View style={styles.detailCard}>
          <Text style={styles.position}>{position}</Text>

          <Text style={styles.detailLabel}>Preferred Position</Text>
        </View>
      </View>

      {/* SEASON STATISTICS */}

      <Text style={styles.sectionTitle}>Season Statistics</Text>

      <Text style={styles.description}>Season {activeTeam.season}</Text>

      <View style={styles.statisticsGrid}>
        {statistics.map((statistic) => (
          <View key={statistic.label} style={styles.statCard}>
            <Text style={styles.statValue}>{statistic.value}</Text>

            <Text style={styles.statLabel}>{statistic.label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.helperText}>
        Statistics will become available when match and season management are
        introduced.
      </Text>

      {/* PLAYER MANAGEMENT */}

      <Text style={styles.sectionTitle}>Player Management</Text>

      <ActionButton
        label="Edit Player Details"
        onPress={() =>
          router.push({
            pathname: "/edit-player",
            params: {
              playerId: player.id,
            },
          })
        }
        clubId={clubId}
        disabled={isArchived}
      />

      <ActionButton
        label="Manage Profile Photo"
        onPress={() =>
          router.push({
            pathname: "/player-photo",
            params: { playerId: player.id },
          })
        }
        clubId={clubId}
        disabled={isArchived}
      />

      <ActionButton
        label="Linked Parents / Guardians"
        onPress={() => {}}
        variant="secondary"
        clubId={clubId}
        disabled
      />

      {/* PERMANENT PLAYER INFORMATION */}

      <View style={styles.infoCard}>
        <Text style={styles.cardTitle}>Player Information</Text>

        <Text style={styles.infoLabel}>
          Permanent MatchVote Registration Number
        </Text>

        <Text style={styles.infoValue} selectable>
          {player.registrationNumber}
        </Text>

        <ActionButton
          label="Copy Registration Number"
          onPress={handleCopyRegistrationNumber}
          variant="neutral"
          clubId={clubId}
        />

        {copyMessage !== "" && (
          <Text style={styles.helperText}>{copyMessage}</Text>
        )}

        <Text style={styles.infoLabel}>Registered team</Text>

        <Text style={styles.infoValue}>{activeTeam.name}</Text>

        <Text style={styles.infoLabel}>Age group</Text>

        <Text style={styles.infoValue}>{activeTeam.ageGroup}</Text>

        <Text style={styles.infoLabel}>Season</Text>

        <Text style={styles.infoValue}>{activeTeam.season}</Text>

        <Text style={styles.helperText}>
          This registration number belongs to the player and remains unchanged
          when they join another team or club, change personal details or move
          into a new season.
        </Text>
      </View>

      {/* PLAYER STATUS MANAGEMENT */}

      <Text style={styles.sectionTitle}>Player Status</Text>

      <Text style={styles.description}>
        Archiving a player will remove them from the active squad without
        deleting their historical records.
      </Text>

      <ActionButton
        label={isArchived ? "Restore Player" : "Archive Player"}
        onPress={() => {}}
        variant={isArchived ? "success" : "danger"}
        disabled
      />

      {/* RETURN TO SQUAD */}

      <ActionButton
        label={`Return to ${t.squad}`}
        onPress={() => router.dismissTo("/manage-players")}
        variant="neutral"
      />

      {/* DEVELOPMENT NOTICE */}

      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          Development mode: player information is stored temporarily in React
          Context. Permanent storage and account permissions will be introduced
          with our database.
        </Text>
      </View>

      <Text style={styles.footer}>MatchVote Development Version</Text>
    </ScrollView>
  );
}

// ==========================================
// DYNAMIC PLAYER PROFILE STYLING
// ==========================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    // GENERAL SCREEN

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

    // PLAYER BRANDING

    branding: {
      backgroundColor: theme.primary,
      borderRadius: radius.xl,
      padding: spacing.xl,
      alignItems: "center",
      marginBottom: spacing.xl,
    },

    avatar: {
      width: 90,
      height: 90,
      borderRadius: radius.full,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.lg,
    },

    initials: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
    },

    playerName: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.onPrimary,
      textAlign: "center",
      marginBottom: spacing.sm,
    },

    teamName: {
      fontSize: fontSize.lg,
      fontWeight: "600",
      color: theme.onPrimary,
      textAlign: "center",
      marginBottom: spacing.xs,
    },

    teamDetails: {
      fontSize: fontSize.sm,
      color: theme.onPrimary,
      textAlign: "center",
      marginBottom: spacing.md,
    },

    playerReference: {
      fontSize: fontSize.sm,
      color: theme.onPrimary,
      letterSpacing: 1,
      marginBottom: spacing.lg,
    },

    statusBadge: {
      borderRadius: radius.full,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },

    statusText: {
      fontSize: fontSize.xs,
      fontWeight: "bold",
    },

    // PLAYER DETAILS

    detailsRow: {
      flexDirection: "row",
      gap: spacing.md,
      marginBottom: spacing.lg,
    },

    detailCard: {
      flex: 1,
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: theme.border,
      padding: spacing.lg,
      alignItems: "center",
      justifyContent: "center",
    },

    shirtNumber: {
      fontSize: fontSize.display,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.xs,
    },

    position: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
      marginBottom: spacing.sm,
    },

    detailLabel: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      textAlign: "center",
    },

    // SECTION HEADINGS

    sectionTitle: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.text,
      marginTop: spacing.xl,
      marginBottom: spacing.md,
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 22,
      marginBottom: spacing.lg,
    },

    // SEASON STATISTICS

    statisticsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: spacing.sm,
    },

    statCard: {
      width: "31%",
      flexGrow: 1,
      minHeight: 95,
      backgroundColor: theme.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: theme.border,
      padding: spacing.sm,
      alignItems: "center",
      justifyContent: "center",
    },

    statValue: {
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

    helperText: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      lineHeight: 20,
      marginTop: spacing.md,
    },

    // PERMANENT PLAYER INFORMATION

    infoCard: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: theme.border,
      padding: spacing.xl,
      marginTop: spacing.xl,
    },

    cardTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.lg,
    },

    infoLabel: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      marginBottom: spacing.xs,
    },

    infoValue: {
      fontSize: fontSize.md,
      color: theme.text,
      fontWeight: "600",
      marginBottom: spacing.lg,
    },

    // DEVELOPMENT NOTICE

    notice: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.md,
      padding: spacing.lg,
      marginTop: spacing.xxl,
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
