import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useClubs } from "../context/ClubContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { usePlayers } from "../context/PlayerContext";
import { useLocale } from "../hooks/useLocale";

import {
  Image,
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
  const { session, isLoading, isPasswordRecovery } = useAuth();

  // ========================================
  // GLOBAL APPLICATION THEME
  // ========================================

  // No club ID is supplied because the
  // welcome screen uses PBA branding.

  const { theme, isDark, toggleMode } = useAppTheme();
  // Access regional preferences and translations.

  const { t, locale, preference, setLocalePreference } = useLocale();
  // Development demo loading functions.
  const { loadDemoClub } = useClubs();
  const { loadDemoPlayers } = usePlayers();
  const { clearPlayerAccount } = usePlayerAccounts();

  // Launch the preconfigured development club.
  function handleLaunchDemo() {
    if (!__DEV__) {
      return;
    }

    clearPlayerAccount();
    loadDemoClub();
    loadDemoPlayers();

    router.push("/club-dashboard");
  }

  // Launch the development player account portal.
  function handleLaunchPlayerAccount() {
    if (!__DEV__) {
      return;
    }

    clearPlayerAccount();
    loadDemoClub();
    loadDemoPlayers();

    router.push("/player-account");
  }

  const [showLanguageOptions, setShowLanguageOptions] = useState(false);

  // Generate styles using the current theme.

  const styles = createStyles(theme);

  // ========================================
  // NAVIGATION FUNCTIONS
  // ========================================

  function handleRegister() {
    router.push("/register");
  }

  function handleSignIn() {
    router.push("/sign-in");
  }

  function handleOpenVoting() {
    router.push("/voting");
  }

  // ========================================
  // RENDER WELCOME SCREEN
  // ========================================
  if (isLoading) {
    return null;
  }

  if (session && isPasswordRecovery) {
    return <Redirect href="/reset-password" />;
  }

  if (session) {
    return <Redirect href="/my-account" />;
  }
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* LIGHT AND DARK MODE SWITCH */}

      <View style={styles.appearanceRow}>
        <Pressable
          onPress={() => setShowLanguageOptions(!showLanguageOptions)}
          accessibilityRole="button"
          accessibilityLabel="Change language"
          accessibilityState={{ expanded: showLanguageOptions }}
          style={styles.appearanceButton}
        >
          <Text style={styles.appearanceIcon}>
            {preference === "system" ? "🌐" : locale === "en-GB" ? "🇬🇧" : "🇺🇸"}
          </Text>

          <Text style={styles.appearanceText}>Language</Text>
        </Pressable>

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

      {/* LANGUAGE SELECTION MENU */}

      {showLanguageOptions && (
        <View style={styles.languageMenu}>
          <Text style={styles.languageTitle}>Language Preferences</Text>

          {(
            [
              { value: "system", label: "🌐 Automatic" },
              { value: "en-GB", label: "🇬🇧 British English" },
              { value: "en-US", label: "🇺🇸 American English" },
            ] as const
          ).map((option) => (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{
                checked: preference === option.value,
              }}
              onPress={() => {
                setLocalePreference(option.value);
                setShowLanguageOptions(false);
              }}
              style={[
                styles.languageOption,
                preference === option.value && styles.selectedLanguageOption,
              ]}
            >
              <Text style={styles.languageOptionText}>{option.label}</Text>

              {preference === option.value && (
                <Text style={styles.languageCheck}>✓</Text>
              )}
            </Pressable>
          ))}
        </View>
      )}

      {/* PBA BRANDING */}

      <View style={styles.branding}>
        <Image
          source={require("../../assets/images/pba-logo.png")}
          style={styles.brandLogo}
          resizeMode="contain"
          accessibilityLabel="PBA — Play. Believe. Achieve. Every performance counts."
        />
      </View>

      {/* WELCOME MESSAGE */}

      <Text style={styles.title}>Welcome to PBA</Text>

      <View
        style={{
          alignSelf: "center",
          marginBottom: spacing.xl,
          gap: spacing.sm,
        }}
      >
        {[
          "Manage your football team",
          "Follow live matches",
          "Take part in player voting",
        ].map((item) => (
          <View
            key={item}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
            }}
          >
            <Text style={{ fontSize: 18 }}>⚽</Text>

            <Text
              style={{
                fontSize: fontSize.md,
                color: theme.secondaryText,
                lineHeight: 24,
                flexShrink: 1,
              }}
            >
              {item}
            </Text>
          </View>
        ))}
      </View>

      {/* REGISTER */}

      <ActionButton
        label="Register"
        onPress={handleRegister}
        variant="primary"
      />

      <Text style={styles.description}>
        Create an account as a manager, coach, player, parent or guardian.
      </Text>

      {/* SIGN IN */}

      <ActionButton label="Sign In" onPress={handleSignIn} variant="neutral" />

      <Text style={styles.description}>
        Already registered? Access your account.
      </Text>

      {/* FUTURE SPORTS */}

      {/* FUTURE SPORTS */}

      <View style={styles.futureSportsSection}>
        <Text style={styles.futureSportsTitle}>More Sports Coming Soon</Text>

        <Text style={styles.futureSportsIcons}>🏉 🏀 🏑 🏒 🏏 🏐</Text>
      </View>

      {/* DEVELOPMENT ACCESS - DEVELOPMENT BUILDS ONLY */}

      {__DEV__ && (
        <View style={styles.developmentSection}>
          <Text style={styles.developmentTitle}>Development Access</Text>

          <ActionButton
            label="⚡ Club Administration"
            onPress={handleLaunchDemo}
            variant="primary"
          />

          <Text style={styles.description}>
            Access the demo club, manage teams and players, and send membership
            requests.
          </Text>

          <ActionButton
            label="Parent / Player Account"
            onPress={handleLaunchPlayerAccount}
            variant="primary"
          />

          <Text style={styles.description}>
            Access a fictional parent or player account and manage membership
            requests.
          </Text>

          <ActionButton
            label="Open Voting Demo"
            onPress={handleOpenVoting}
            variant="neutral"
          />
        </View>
      )}

      {/* APPLICATION FOOTER */}

      <Text style={styles.footer}>
        {__DEV__ ? "PBA Development Version" : "PBA"}
      </Text>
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
      justifyContent: "space-between",
      gap: spacing.sm,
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

    // ========================================
    // LANGUAGE SELECTION STYLES
    // ========================================

    languageMenu: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginBottom: spacing.xl,
      gap: spacing.sm,
    },

    languageTitle: {
      fontSize: fontSize.md,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.sm,
    },

    languageOption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: theme.border,
      minHeight: 48,
    },

    selectedLanguageOption: {
      backgroundColor: theme.surfaceSecondary,
      borderColor: theme.primary,
    },

    languageOptionText: {
      fontSize: fontSize.sm,
      color: theme.text,
      fontWeight: "600",
    },

    languageCheck: {
      fontSize: fontSize.md,
      color: theme.primary,
      fontWeight: "bold",
    },

    brandLogo: {
      width: "100%",
      maxWidth: 450,
      height: 130,
      backgroundColor: "#FFFFFF",
      borderRadius: radius.md,
      alignSelf: "center",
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

    // ========================================
    // FUTURE SPORTS SECTION
    // ========================================

    futureSportsSection: {
      backgroundColor: theme.surfaceSecondary,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: radius.lg,

      padding: spacing.xl,

      marginTop: spacing.xl,

      alignItems: "center",

      gap: spacing.md,
    },

    futureSportsTitle: {
      fontSize: fontSize.lg,

      fontWeight: "bold",

      color: theme.text,

      textAlign: "center",
    },

    futureSportsIcons: {
      fontSize: 28,

      textAlign: "center",
    },

    futureSportsDescription: {
      fontSize: fontSize.sm,

      color: theme.secondaryText,

      textAlign: "center",

      lineHeight: 22,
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
