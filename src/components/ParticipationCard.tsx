import { StyleSheet, Text, View } from "react-native";

// =====================================
// MATCHVOTE - PARTICIPATION CARD
// =====================================

// Information required by the component.

type ParticipationProps = {
  totalVotes: number;
  totalParents: number;
};

// =====================================
// PARTICIPATION COMPONENT
// =====================================

export default function ParticipationCard({
  totalVotes,
  totalParents,
}: ParticipationProps) {
  // Calculate the participation percentage.

  const percentage =
    totalParents > 0 ? Math.round((totalVotes / totalParents) * 100) : 0;

  // Calculate outstanding votes.

  const outstandingVotes = totalParents - totalVotes;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Parent participation</Text>

      {/* VOTING STATISTICS */}

      <View style={styles.resultHeader}>
        <Text style={styles.statNumber}>
          {totalVotes}/{totalParents}
        </Text>

        <Text style={styles.percentage}>{percentage}%</Text>
      </View>

      {/* PARTICIPATION PROGRESS BAR */}

      <View
        style={styles.progressTrack}
        accessibilityRole="progressbar"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: percentage,
        }}
      >
        <View style={[styles.progressFill, { width: `${percentage}%` }]} />
      </View>

      {/* OUTSTANDING PARENTS */}

      <Text style={styles.footer}>{outstandingVotes} parents yet to vote</Text>
    </View>
  );
}

// =====================================
// COMPONENT STYLING
// =====================================

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#203329",
    padding: 20,
    borderRadius: 12,
    marginBottom: 15,
  },

  heading: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 15,
  },

  resultHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },

  statNumber: {
    color: "#ffffff",
    fontSize: 30,
    fontWeight: "bold",
    marginTop: 5,
  },

  percentage: {
    color: "#4ade80",
    fontSize: 25,
    fontWeight: "bold",
  },

  progressTrack: {
    height: 9,
    backgroundColor: "#35463c",
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 10,
  },

  progressFill: {
    height: "100%",
    backgroundColor: "#4ade80",
    borderRadius: 10,
  },

  footer: {
    color: "#94a3b8",
    fontSize: 13,
    textAlign: "center",
    marginTop: 15,
    lineHeight: 20,
  },
});
