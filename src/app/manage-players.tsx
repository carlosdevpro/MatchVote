import { useRouter } from "expo-router";
import { useState } from "react";

import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import ActionButton from "../components/ActionButton";
import ClubLogo from "../components/ClubLogo";
import PlayerAvatar from "../components/PlayerAvatar";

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

import type { PlayerPosition } from "../types";

// ==========================================
// POSITION FILTERS
// ==========================================

const positionFilters = [
  { value: "all", label: "All" },
  { value: "goalkeeper", label: "GK" },
  { value: "defender", label: "DEF" },
  { value: "midfielder", label: "MID" },
  { value: "forward", label: "FWD" },
] as const;

type PositionFilter = PlayerPosition | "all";

const positionLabels: Record<PlayerPosition, string> = {
  goalkeeper: "Goalkeeper",
  defender: "Defender",
  midfielder: "Midfielder",
  forward: "Forward",
};

// ==========================================
// SQUAD MANAGEMENT SCREEN
// ==========================================

export default function ManagePlayersScreen() {
  const router = useRouter();

  // Access the currently selected club and team.

  const { activeClub, activeTeam } = useClubs();

  // Access players belonging to the selected team.

  const {
    activeTeamPlayers,
    activeTeamArchivedPlayers,
    activeTeamPendingPlayers,
  } = usePlayers();

  // Apply club branding and application theme.

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  // Access regional translations.

  const { t } = useLocale();

  // ========================================
  // SCREEN STATE
  // ========================================

  const [search, setSearch] = useState("");

  const [positionFilter, setPositionFilter] = useState<PositionFilter>("all");

  const [showArchived, setShowArchived] = useState(false);

  // ========================================
  // FILTER AND SORT PLAYERS
  // ========================================

  const displayedPlayers = showArchived
    ? activeTeamArchivedPlayers
    : activeTeamPlayers;

  const searchTerm = search.trim().toLowerCase();

  const filteredPlayers = displayedPlayers
    .filter((player) => {
      const fullName = getPlayerFullName(player).toLowerCase();

      // Normalise registration numbers for flexible searching.

      const registrationNumber = player.registrationNumber
        .toLowerCase()
        .replace(/[\s-]/g, "");

      const registrationSearch = searchTerm.replace(/[\s-]/g, "");

      // Search by player name, shirt number or registration number.

      const matchesSearch =
        fullName.includes(searchTerm) ||
        (player.shirtNumber !== null &&
          String(player.shirtNumber).includes(searchTerm)) ||
        (registrationSearch !== "" &&
          registrationNumber.includes(registrationSearch));

      const matchesPosition =
        positionFilter === "all" || player.preferredPosition === positionFilter;

      return matchesSearch && matchesPosition;
    })
    .sort((a, b) => getPlayerFullName(a).localeCompare(getPlayerFullName(b)));

  // ========================================
  // NO ACTIVE TEAM
  // ========================================

  if (!activeTeam) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>No Team Selected</Text>

        <Text style={styles.subtitle}>
          Select a team before managing players.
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
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* TEAM BRANDING */}

      <View style={styles.header}>
        <ClubLogo clubId={clubId} clubName={activeClub?.name} size={80} />

        <Text style={styles.title}>{t.manageSquad}</Text>

        <Text style={styles.teamName}>{activeTeam.name}</Text>

        <Text style={styles.subtitle}>{activeTeam.season}</Text>
      </View>

      {/* PLAYER STATISTICS */}

      <View style={styles.statisticsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{activeTeamPlayers.length}</Text>

          <Text style={styles.statLabel}>Active Players</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {activeTeamArchivedPlayers.length}
          </Text>

          <Text style={styles.statLabel}>Archived Players</Text>
        </View>
      </View>

      {/* REGISTER A NEW PLAYER */}

      <ActionButton
        label="+ Add Player"
        onPress={() => router.push("/register-player")}
        clubId={clubId}
      />

      {/* PENDING MEMBERSHIP REQUESTS */}

      <View style={{ marginTop: spacing.md }}>
        <ActionButton
          label={`Membership Requests (${activeTeamPendingPlayers.length})`}
          onPress={() => router.push("/membership-requests")}
          variant="neutral"
          clubId={clubId}
        />
      </View>

      {/* ACTIVE AND ARCHIVED TABS */}

      <View style={styles.tabRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: !showArchived }}
          onPress={() => setShowArchived(false)}
          style={[styles.tab, !showArchived && styles.selectedTab]}
        >
          <Text
            style={[styles.tabText, !showArchived && styles.selectedTabText]}
          >
            Active ({activeTeamPlayers.length})
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: showArchived }}
          onPress={() => setShowArchived(true)}
          style={[styles.tab, showArchived && styles.selectedTab]}
        >
          <Text
            style={[styles.tabText, showArchived && styles.selectedTabText]}
          >
            Archived ({activeTeamArchivedPlayers.length})
          </Text>
        </Pressable>
      </View>

      {/* PLAYER SEARCH */}

      <TextInput
        style={styles.searchInput}
        value={search}
        onChangeText={setSearch}
        placeholder="Name, shirt no. or registration no."
        placeholderTextColor={theme.placeholder}
        accessibilityLabel="Search by player name, shirt number or registration number"
        autoCorrect={false}
        autoCapitalize="none"
      />

      {/* POSITION FILTERS */}

      <View style={styles.filterRow}>
        {positionFilters.map((filter) => (
          <Pressable
            key={filter.value}
            accessibilityRole="button"
            accessibilityState={{
              selected: positionFilter === filter.value,
            }}
            onPress={() => setPositionFilter(filter.value)}
            style={[
              styles.filterButton,
              positionFilter === filter.value && styles.selectedTab,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                positionFilter === filter.value && styles.selectedTabText,
              ]}
            >
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* PLAYER LIST HEADING */}

      <Text style={styles.sectionTitle}>
        {showArchived ? "Archived Players" : t.squad} ({filteredPlayers.length})
      </Text>

      {/* EMPTY PLAYER LIST */}

      {filteredPlayers.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>👥</Text>

          <Text style={styles.emptyTitle}>
            {displayedPlayers.length === 0
              ? showArchived
                ? "No Archived Players"
                : "No Players Registered"
              : "No Matching Players"}
          </Text>

          <Text style={styles.subtitle}>
            {displayedPlayers.length === 0
              ? showArchived
                ? "Archived players will appear here."
                : `Add your first player to start building your ${t.squad.toLowerCase()}.`
              : "Try changing your search or position filter."}
          </Text>
        </View>
      )}

      {/* REGISTERED PLAYERS */}

      {filteredPlayers.map((player) => (
        <Pressable
          key={player.id}
          accessibilityRole="button"
          accessibilityLabel={`View profile for ${getPlayerFullName(player)}, number ${player.shirtNumber ?? "not assigned"}`}
          onPress={() =>
            router.push({
              pathname: "/player-profile",
              params: {
                playerId: player.id,
              },
            })
          }
          style={({ pressed }) => [
            styles.playerCard,
            pressed && { opacity: 0.7 },
          ]}
        >
          <PlayerAvatar player={player} clubId={clubId} size={48} />
          <View style={styles.shirtNumber}>
            <Text style={styles.shirtNumberText}>
              {player.shirtNumber ?? "–"}
            </Text>
          </View>

          <View style={styles.playerDetails}>
            <Text style={styles.playerName}>{getPlayerFullName(player)}</Text>

            <Text style={styles.playerPosition}>
              {player.preferredPosition
                ? positionLabels[player.preferredPosition]
                : "Position not specified"}
            </Text>

            <Text style={styles.playerReference}>
              {player.registrationNumber}
            </Text>
          </View>

          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>
              {player.status === "active" ? "Active" : "Archived"}
            </Text>
          </View>

          {/* Player profile navigation arrow */}
          <Text style={styles.playerArrow}>›</Text>
        </Pressable>
      ))}

      {/* RETURN TO TEAM DASHBOARD */}

      <View style={styles.footerSection}>
        <ActionButton
          label="Return to Team Dashboard"
          onPress={() => router.dismissTo("/team-dashboard")}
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
    },

    header: {
      alignItems: "center",
      marginBottom: spacing.xl,
      gap: spacing.sm,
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

    statisticsRow: {
      flexDirection: "row",
      gap: spacing.md,
      marginBottom: spacing.xl,
    },

    statCard: {
      flex: 1,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      alignItems: "center",
    },

    statNumber: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
    },

    statLabel: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      textAlign: "center",
      marginTop: spacing.xs,
    },

    tabRow: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.xl,
      marginBottom: spacing.lg,
    },

    tab: {
      flex: 1,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 44,
    },

    selectedTab: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },

    tabText: {
      fontSize: fontSize.sm,
      fontWeight: "600",
      color: theme.text,
    },

    selectedTabText: {
      color: theme.onPrimary,
    },

    searchInput: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.lg,
      fontSize: fontSize.md,
      color: theme.text,
      marginBottom: spacing.md,
    },

    filterRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
      marginBottom: spacing.xl,
    },

    filterButton: {
      flexGrow: 1,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 44,
    },

    sectionTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.md,
    },

    emptyCard: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.xl,
      alignItems: "center",
      gap: spacing.md,
    },

    emptyIcon: {
      fontSize: 42,
    },

    emptyTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },
    // Player profile navigation indicator.
    playerArrow: {
      fontSize: fontSize.xxl,
      color: theme.secondaryText,
      fontWeight: "600",
    },

    playerCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
      gap: spacing.sm,
    },

    shirtNumber: {
      width: 32,
      height: 32,
      borderRadius: radius.sm,
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },

    shirtNumberText: {
      fontSize: fontSize.md,
      fontWeight: "bold",
      color: theme.onPrimary,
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

    playerPosition: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
    },

    playerReference: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
    },

    statusBadge: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },

    statusText: {
      fontSize: fontSize.xs,
      fontWeight: "600",
      color: theme.text,
    },

    footerSection: {
      marginTop: spacing.xxl,
      gap: spacing.lg,
    },

    footer: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      textAlign: "center",
    },
  });
}
