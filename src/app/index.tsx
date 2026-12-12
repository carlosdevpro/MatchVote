import { useRouter } from "expo-router";

import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import ActionButton from "../components/ActionButton";

import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

// ==========================================
// WELCOME SCREEN
// ==========================================

export default function WelcomeScreen() {
  const router = useRouter();

  // ========================================
  // GLOBAL APPLICATION THEME
  // ========================================

  // No club ID is supplied because the
  // welcome screen uses MatchVote branding.

  const { theme, isDark, toggleMode } = useAppTheme();

  // Generate styles using the current theme.

  const styles = createStyles(theme);

  // ========================================
  // NAVIGATION FUNCTIONS
  // ========================================

  function handleCreateClub() {
    router.push("/create-club");
  }

  function handleJoinTeam() {
    Alert.alert("Join a Team", "Team registration is coming soon.");
  }

  function handleSignIn() {
    Alert.alert("Sign In", "Account registration is coming soon.");
  }

  function handleOpenVoting() {
    router.push("/voting");
  }

  // ========================================
  // RENDER WELCOME SCREEN
  // ========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* LIGHT AND DARK MODE SWITCH */}

      <View style={styles.appearanceRow}>
        <Pressable
          onPress={toggleMode}
          accessibilityRole="button"
          accessibilityLabel={
            isDark ? "Switch to light mode" : "Switch to dark mode"
          }
          style={({ pressed }) => [
            styles.appearanceButton,

            pressed && {
              opacity: 0.7,
            },
          ]}
        >
          <Text style={styles.appearanceIcon}>{isDark ? "☀️" : "🌙"}</Text>

          <Text style={styles.appearanceText}>
            {isDark ? "Light mode" : "Dark mode"}
          </Text>
        </Pressable>
      </View>

      {/* MATCHVOTE BRANDING */}

      <View style={styles.branding}>
        <Text style={styles.logo}>⚽</Text>

        <Text style={styles.appName}>MatchVote</Text>

        <Text style={styles.tagline}>Every performance counts.</Text>
      </View>

      {/* WELCOME MESSAGE */}

      <Text style={styles.title}>Welcome to MatchVote</Text>

      <Text style={styles.subtitle}>
        Bring your football community together one match at a time.
      </Text>

      {/* CREATE A CLUB */}

      <ActionButton
        label="Create a Club"
        onPress={handleCreateClub}
        variant="primary"
      />

      <Text style={styles.description}>
        Register your football club and start creating teams.
      </Text>

      {/* JOIN A TEAM */}

      <ActionButton
        label="Join a Team"
        onPress={handleJoinTeam}
        variant="neutral"
      />

      <Text style={styles.description}>
        Join an existing team using your unique joining code.
      </Text>

      {/* SIGN IN */}

      <ActionButton label="Sign In" onPress={handleSignIn} variant="neutral" />

      <Text style={styles.description}>
        Already registered? Access your account.
      </Text>

      {/* DEVELOPMENT ACCESS */}

      <View style={styles.developmentSection}>
        <Text style={styles.developmentTitle}>Development Access</Text>

        <ActionButton
          label="Open Voting Demo"
          onPress={handleOpenVoting}
          variant="neutral"
        />
      </View>

      {/* APPLICATION FOOTER */}

      <Text style={styles.footer}>MatchVote Development Version</Text>
    </ScrollView>
  );
}

// ==========================================
// DYNAMIC SCREEN STYLES
// ==========================================

// This function receives the current theme
// and generates the appropriate screen styles.
//
// No hardcoded colours are required.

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

      paddingTop: spacing.xxxl,

      paddingBottom: spacing.xxxl,
    },

    appearanceRow: {
      flexDirection: "row",

      justifyContent: "flex-end",

      marginBottom: spacing.xl,
    },

    appearanceButton: {
      flexDirection: "row",

      alignItems: "center",

      justifyContent: "center",

      backgroundColor: theme.surfaceSecondary,

      paddingHorizontal: spacing.md,

      paddingVertical: spacing.sm,

      borderRadius: radius.full,

      gap: spacing.sm,

      minHeight: 44,
    },

    appearanceIcon: {
      fontSize: fontSize.md,
    },

    appearanceText: {
      fontSize: fontSize.xs,

      fontWeight: "600",

      color: theme.text,
    },

    branding: {
      alignItems: "center",

      marginBottom: spacing.xxxl,
    },

    logo: {
      fontSize: 65,

      marginBottom: spacing.md,
    },

    appName: {
      fontSize: fontSize.display,

      fontWeight: "bold",

      color: theme.text,
    },

    tagline: {
      fontSize: fontSize.md,

      color: theme.secondaryText,

      marginTop: spacing.sm,
    },

    title: {
      fontSize: fontSize.xl,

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

    description: {
      fontSize: fontSize.sm,

      color: theme.secondaryText,

      textAlign: "center",

      lineHeight: 20,

      marginTop: spacing.sm,

      marginBottom: spacing.md,
    },

    developmentSection: {
      marginTop: spacing.xxl,

      paddingTop: spacing.xl,

      borderTopWidth: 1,

      borderTopColor: theme.border,
    },

    developmentTitle: {
      fontSize: fontSize.sm,

      color: theme.secondaryText,

      textAlign: "center",

      fontWeight: "600",
    },

    footer: {
      fontSize: fontSize.xs,

      color: theme.secondaryText,

      textAlign: "center",

      marginTop: spacing.xxl,
    },
  });
}
