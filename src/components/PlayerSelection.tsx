import { Pressable, StyleSheet, Text, View } from "react-native";

// =====================================
// MATCHVOTE - PLAYER SELECTION
// =====================================

// Information required by the component.

type PlayerSelectionProps = {
  players: string[];
  selectedPlayer: string | null;
  onSelect: (player: string) => void;
  disabled?: boolean;
};

// =====================================
// PLAYER SELECTION COMPONENT
// =====================================

export default function PlayerSelection({
  players,
  selectedPlayer,
  onSelect,
  disabled = false,
}: PlayerSelectionProps) {
  return (
    <View style={styles.container}>
      {/* DISPLAY MESSAGE IF NO PLAYERS */}

      {players.length === 0 && (
        <Text style={styles.emptyMessage}>
          No players have been added to this team.
        </Text>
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
            accessibilityState={{
              checked: isSelected,
              disabled: disabled,
            }}
            style={[
              styles.playerButton,
              isSelected && styles.selectedPlayer,
              disabled && styles.disabledPlayer,
            ]}
          >
            {/* PLAYER NAME */}

            <Text style={styles.playerName}>{player}</Text>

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
// COMPONENT STYLING
// =====================================

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
  },

  playerButton: {
    backgroundColor: "#203329",
    padding: 16,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: "transparent",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  selectedPlayer: {
    backgroundColor: "#166534",
    borderColor: "#4ade80",
  },

  playerName: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },

  selectionCircle: {
    width: 25,
    height: 25,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#94a3b8",
    alignItems: "center",
    justifyContent: "center",
  },

  selectedCircle: {
    backgroundColor: "#4ade80",
    borderColor: "#4ade80",
  },

  checkmark: {
    color: "#14532d",
    fontSize: 16,
    fontWeight: "bold",
  },

  disabledPlayer: {
    opacity: 0.5,
  },

  emptyMessage: {
    color: "#94a3b8",
    fontSize: 14,
    textAlign: "center",
    padding: 15,
  },
});
