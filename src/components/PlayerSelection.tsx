import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

// =====================================
// MATCHVOTE - PLAYER SELECTION
// =====================================

// Information required by the component.
// clubId is optional for club-specific branding.

type PlayerSelectionProps = {
  players: string[];
  selectedPlayer: string | null;
  onSelect: (player: string) => void;
  disabled?: boolean;
  clubId?: string;
};

// =====================================
// PLAYER SELECTION COMPONENT
// =====================================

export default function PlayerSelection({
  players,
  selectedPlayer,
  onSelect,
  disabled = false,
  clubId,
}: PlayerSelectionProps) {
  // Retrieve the platform or club-specific theme.

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  return (
    <View style={styles.container}>
      {/* DISPLAY MESSAGE IF NO PLAYERS */}

      {players.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>⚽</Text>

          <Text style={styles.emptyMessage}>
            No players have been added to this team.
          </Text>
        </View>
      )}

      {/* LOOP THROUGH THE PLAYER LIST */}

      {players.map((player) => {
        // Check whether this player is selected.

        const isSelected = selectedPlayer === player;

        return (
          <Pressable
            key={player}
            onPress={() => onSelect(player)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityLabel={player}
            accessibilityState={{
              checked: isSelected,
              disabled: disabled,
            }}
            style={({ pressed }) => [
              styles.playerButton,
              isSelected && styles.selectedPlayer,
              disabled && styles.disabledPlayer,
              pressed && !disabled && styles.pressedPlayer,
            ]}
          >
            {/* PLAYER NAME */}

            <Text
              style={[
                styles.playerName,
                isSelected && styles.selectedPlayerName,
              ]}
            >
              {player}
            </Text>

            {/* SELECTION INDICATOR */}

            <View
              style={[
                styles.selectionCircle,
                isSelected && styles.selectedCircle,
              ]}
            >
              {isSelected && <Text style={styles.checkmark}>✓</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// =====================================
// DYNAMIC COMPONENT STYLING
// =====================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    container: {
      marginTop: spacing.md,
    },

    // =================================
    // DEFAULT PLAYER BUTTON
    // =================================

    playerButton: {
      backgroundColor: theme.surface,
      padding: spacing.lg,
      borderRadius: radius.md,
      marginBottom: spacing.md,
      borderWidth: 2,
      borderColor: theme.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: layout.buttonMinHeight,
    },

    playerName: {
      color: theme.text,
      fontSize: fontSize.md,
      fontWeight: "600",
      flex: 1,
      marginRight: spacing.md,
    },

    // =================================
    // SELECTED PLAYER
    // =================================

    // The selected player inherits the
    // club's primary branding colour.

    selectedPlayer: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },

    selectedPlayerName: {
      color: theme.onPrimary,
    },

    // =================================
    // SELECTION INDICATOR
    // =================================

    selectionCircle: {
      width: 26,
      height: 26,
      borderRadius: radius.full,
      borderWidth: 2,
      borderColor: theme.secondaryText,
      alignItems: "center",
      justifyContent: "center",
    },

    selectedCircle: {
      backgroundColor: theme.onPrimary,
      borderColor: theme.onPrimary,
    },

    checkmark: {
      color: theme.primary,
      fontSize: fontSize.md,
      fontWeight: "bold",
    },

    // =================================
    // INTERACTION STATES
    // =================================

    disabledPlayer: {
      opacity: 0.5,
    },

    pressedPlayer: {
      opacity: 0.8,
    },

    // =================================
    // EMPTY PLAYER LIST
    // =================================

    emptyCard: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.lg,
      padding: spacing.xl,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: "center",
    },

    emptyIcon: {
      fontSize: 32,
      marginBottom: spacing.md,
    },

    emptyMessage: {
      color: theme.secondaryText,
      fontSize: fontSize.sm,
      textAlign: "center",
      lineHeight: 22,
    },
  });
}
