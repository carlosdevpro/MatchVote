import { StyleSheet, Text, View } from "react-native";

import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

// =====================================
// MATCHVOTE - PARTICIPATION CARD
// =====================================

// Information required by the component.
// clubId is optional for club-specific branding.

type ParticipationProps = {
  totalVotes: number;
  totalParents: number;
  clubId?: string;
};

// =====================================
// PARTICIPATION COMPONENT
// =====================================

export default function ParticipationCard({
  totalVotes,
  totalParents,
  clubId,
}: ParticipationProps) {
  // Retrieve the platform or club-specific theme.
  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  // Calculate the participation percentage.
  // Prevent the progress bar exceeding 100%.

  const percentage =
    totalParents > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((totalVotes / totalParents) * 100)),
        )
      : 0;

  // Prevent negative outstanding vote numbers.

  const outstandingVotes = Math.max(0, totalParents - totalVotes);

  // Check whether all eligible parents have voted.

  const isComplete = totalParents > 0 && outstandingVotes === 0;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Parent participation</Text>

      {/* VOTING STATISTICS */}

      <View style={styles.resultHeader}>
        <Text style={styles.statNumber}>
          {totalVotes}/{totalParents}
        </Text>

        <Text
          style={[styles.percentage, isComplete && styles.completePercentage]}
        >
          {percentage}%
        </Text>
      </View>

      {/* PARTICIPATION PROGRESS BAR */}

      <View
        style={styles.progressTrack}
        accessibilityRole="progressbar"
        accessibilityLabel="Parent voting participation"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: percentage,
        }}
      >
        <View
          style={[
            styles.progressFill,
            isComplete && styles.completeProgress,
            { width: `${percentage}%` },
          ]}
        />
      </View>

      {/* OUTSTANDING PARENTS */}

      <Text style={[styles.footer, isComplete && styles.completeText]}>
        {totalParents === 0
          ? "No eligible parents registered"
          : isComplete
            ? "All parents have voted!"
            : outstandingVotes === 1
              ? "1 parent yet to vote"
              : `${outstandingVotes} parents yet to vote`}
      </Text>
    </View>
  );
}

// =====================================
// DYNAMIC COMPONENT STYLING
// =====================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    card: {
      backgroundColor: theme.surface,
      padding: spacing.xl,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: spacing.lg,
    },

    heading: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.lg,
    },

    resultHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: spacing.sm,
    },

    statNumber: {
      color: theme.text,
      fontSize: fontSize.xxl,
      fontWeight: "bold",
    },

    percentage: {
      color: theme.text,
      fontSize: fontSize.xl,
      fontWeight: "bold",
    },

    completePercentage: {
      color: theme.success,
    },

    progressTrack: {
      height: 10,
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.full,
      overflow: "hidden",
      marginTop: spacing.sm,
    },

    progressFill: {
      height: "100%",
      backgroundColor: theme.primary,
      borderRadius: radius.full,
    },

    completeProgress: {
      backgroundColor: theme.success,
    },

    footer: {
      color: theme.secondaryText,
      fontSize: fontSize.sm,
      textAlign: "center",
      marginTop: spacing.lg,
      lineHeight: 20,
    },

    completeText: {
      color: theme.success,
      fontWeight: "600",
    },
  });
}
