import TeamVenuePicker from "../components/TeamVenuePicker";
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

import { useClubs } from "../context/ClubContext";

import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

import {
  createTeam,
  getCurrentSeason,
  hasTeamValidationErrors,
  validateTeamInput,
} from "../lib/teams";

import { capitaliseWords } from "../lib/formatting";
import type { Team, TeamValidationErrors } from "../types";
// ==========================================
// AVAILABLE AGE GROUPS
// ==========================================

// Generate age groups from Under 5s to Under 18s.
// Additional age groups are included for older teams.

const ageGroups = [
  ...Array.from({ length: 14 }, (_, index) => `Under ${index + 5}s`),
  "Under 21s",
  "Under 23s",
  "Open Age",
  "Veterans",
];

// ==========================================
// TEAM REGISTRATION SCREEN
// ==========================================

export default function CreateTeamScreen() {
  const router = useRouter();

  // ========================================
  // CLUB CONTEXT
  // ========================================

  // Access the selected club and team storage.

  const { activeClub, addTeam, activeClubVenues } = useClubs();
  const [homeIds, setHomeIds] = useState<string[]>([]);
  const [defaultId, setDefaultId] = useState<string | null>(null);

  // ========================================
  // INDIVIDUAL CLUB THEME
  // ========================================

  // Retrieve the selected club's branding.
  // If no club is selected, use the default
  // MatchVote platform theme.

  const { theme } = useAppTheme(activeClub?.id);

  const styles = createStyles(theme);

  // ========================================
  // TEAM REGISTRATION FORM
  // ========================================

  const [name, setName] = useState("");

  const [ageGroup, setAgeGroup] = useState("");

  const [season, setSeason] = useState(getCurrentSeason);

  // Control whether the age group list is visible.

  const [showAgeGroups, setShowAgeGroups] = useState(false);

  // ========================================
  // VALIDATION AND REGISTRATION STATE
  // ========================================

  const [errors, setErrors] = useState<TeamValidationErrors>({});

  const [createdTeam, setCreatedTeam] = useState<Team | null>(null);

  const [registrationError, setRegistrationError] = useState("");

  // ========================================
  // CREATE TEAM
  // ========================================

  function handleCreateTeam() {
    setRegistrationError("");

    // Ensure a club has been selected.

    if (!activeClub) {
      setRegistrationError("Please select a club before creating a team.");

      return;
    }

    // Collect the registration details.

    const input = {
      clubId: activeClub.id,

      name,

      ageGroup,

      season,
    };

    // Validate the information.

    const validationErrors = validateTeamInput(input);

    setErrors(validationErrors);

    // Stop registration if validation fails.

    if (hasTeamValidationErrors(validationErrors)) {
      return;
    }

    try {
      // Temporary user ID until authentication
      // is introduced.

      const userId = "demo-user-001";

      // Generate the complete team object.

      const newTeam = createTeam(input, userId);

      // Save the team to our shared Context.

      addTeam(newTeam, homeIds, defaultId);

      // Display the success screen.

      setCreatedTeam(newTeam);

      console.log("Team created:", newTeam);
    } catch (error) {
      console.error("Team registration failed:", error);

      setRegistrationError("Unable to create your team. Please try again.");
    }
  }

  // ========================================
  // NAVIGATION
  // ========================================

  function handleReturnToDashboard() {
    router.replace("/club-dashboard");
  }

  // ========================================
  // RESET FORM
  // ========================================

  function handleReset() {
    setHomeIds([]);
    setDefaultId(null);
    setName("");

    setAgeGroup("");

    setSeason(getCurrentSeason());

    setShowAgeGroups(false);

    setErrors({});

    setCreatedTeam(null);

    setRegistrationError("");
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
          Please create or select a club before registering a team.
        </Text>

        <ActionButton
          label="Return to Club Dashboard"
          onPress={handleReturnToDashboard}
          variant="primary"
        />
      </ScrollView>
    );
  }

  // ========================================
  // REGISTRATION SUCCESS SCREEN
  // ========================================

  if (createdTeam) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        {/* SUCCESS ICON */}

        <View style={styles.successIconContainer}>
          <Text style={styles.successIcon}>✓</Text>
        </View>

        <Text style={styles.title}>Team Created!</Text>

        <Text style={styles.subtitle}>
          Your new team has been successfully registered.
        </Text>

        {/* REGISTERED TEAM DETAILS */}

        <View style={styles.card}>
          <ClubLogo
            clubId={activeClub.id}
            clubName={activeClub.name}
            size={85}
            style={{
              alignSelf: "center",
              marginBottom: spacing.lg,
            }}
          />

          <Text style={styles.label}>Football club</Text>

          <Text style={styles.detail}>{activeClub.name}</Text>

          <View style={styles.separator} />

          <Text style={styles.label}>Team name</Text>

          <Text style={styles.detail}>{createdTeam.name}</Text>

          <View style={styles.separator} />

          <Text style={styles.label}>Age group</Text>

          <Text style={styles.detail}>{createdTeam.ageGroup}</Text>

          <View style={styles.separator} />

          <Text style={styles.label}>Football season</Text>

          <Text style={styles.detail}>{createdTeam.season}</Text>

          <View style={styles.separator} />

          <Text style={styles.label}>Team reference</Text>

          <Text style={styles.detail} selectable>
            {createdTeam.id}
          </Text>

          <View style={styles.separator} />

          <Text style={styles.label}>Team status</Text>

          <View style={styles.activeBadge}>
            <Text style={styles.activeText}>Active</Text>
          </View>
        </View>

        {/* TEAM JOINING CODE */}

        <View style={styles.joiningCodeCard}>
          <Text style={styles.joiningCodeLabel}>Team Joining Code</Text>

          <Text style={styles.joiningCode} selectable>
            {createdTeam.joiningCode}
          </Text>

          <Text style={styles.joiningCodeDescription}>
            Parents will use this code to request membership of your team.
          </Text>
        </View>

        {/* DEVELOPMENT NOTICE */}

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Development mode: this team is stored temporarily in React Context.
            Parent membership requests and permanent database storage will be
            introduced later.
          </Text>
        </View>

        {/* NAVIGATION BUTTONS */}

        <ActionButton
          label="Return to Club Dashboard"
          onPress={handleReturnToDashboard}
          variant="primary"
          clubId={activeClub.id}
        />

        <ActionButton
          label="Register Another Team"
          onPress={handleReset}
          variant="neutral"
        />

        <Text style={styles.footer}>MatchVote Development Version</Text>
      </ScrollView>
    );
  }

  // ========================================
  // TEAM REGISTRATION FORM
  // ========================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* SCREEN HEADING */}

      <Text style={styles.icon}>⚽</Text>

      <Text style={styles.title}>Create Your Team</Text>

      <Text style={styles.subtitle}>Start building your squad.</Text>

      {/* ==================================
          SELECTED CLUB
          ================================== */}

      <View style={styles.clubCard}>
        <ClubLogo
          clubId={activeClub.id}
          clubName={activeClub.name}
          size={85}
          style={{ marginBottom: spacing.lg }}
        />

        <Text style={styles.clubLabel}>Registering a team for</Text>

        <Text style={styles.clubName}>{activeClub.name}</Text>

        <Text style={styles.clubReference}>{activeClub.id}</Text>
      </View>

      {/* ==================================
          REGISTRATION FORM CARD
          ================================== */}

      <View style={styles.card}>
        {/* TEAM NAME */}

        <Text style={styles.label}>Team name *</Text>

        <TextInput
          style={[styles.input, errors.name && styles.inputError]}
          value={name}
          onChangeText={(value) => {
            setName(capitaliseWords(value));

            setErrors((previous) => ({
              ...previous,
              name: undefined,
            }));

            setRegistrationError("");
          }}
          placeholder="e.g. Reds, Blues or Tigers"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="words"
          maxLength={100}
          accessibilityLabel="Team name"
        />

        {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

        <Text style={styles.helpText}>
          Enter a name to identify your team. You can have multiple teams within
          the same age group.
        </Text>

        {/* ==================================
            AGE GROUP SELECTION
            ================================== */}

        <Text style={styles.label}>Age group *</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Select age group"
          accessibilityState={{
            expanded: showAgeGroups,
          }}
          style={[styles.dropdown, errors.ageGroup && styles.inputError]}
          onPress={() => setShowAgeGroups((previous) => !previous)}
        >
          <Text style={[styles.dropdownText, !ageGroup && styles.placeholder]}>
            {ageGroup || "Select an age group"}
          </Text>

          <Text style={styles.dropdownArrow}>{showAgeGroups ? "▲" : "▼"}</Text>
        </Pressable>

        {/* AVAILABLE AGE GROUPS */}

        {showAgeGroups && (
          <View style={styles.optionsContainer}>
            {ageGroups.map((group) => (
              <Pressable
                key={group}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: ageGroup === group,
                }}
                style={[
                  styles.option,
                  ageGroup === group && styles.selectedOption,
                ]}
                onPress={() => {
                  setAgeGroup(group);

                  setShowAgeGroups(false);

                  setErrors((previous) => ({
                    ...previous,
                    ageGroup: undefined,
                  }));

                  setRegistrationError("");
                }}
              >
                <Text
                  style={[
                    styles.optionText,
                    ageGroup === group && styles.selectedOptionText,
                  ]}
                >
                  {group}
                </Text>

                {ageGroup === group && <Text style={styles.checkmark}>✓</Text>}
              </Pressable>
            ))}
          </View>
        )}

        {errors.ageGroup && (
          <Text style={styles.errorText}>{errors.ageGroup}</Text>
        )}

        {/* ==================================
            FOOTBALL SEASON
            ================================== */}

        <Text style={styles.label}>Football season *</Text>

        <TextInput
          style={[styles.input, errors.season && styles.inputError]}
          value={season}
          onChangeText={(value) => {
            setSeason(value);

            setErrors((previous) => ({
              ...previous,
              season: undefined,
            }));

            setRegistrationError("");
          }}
          placeholder="2026/27"
          placeholderTextColor={theme.placeholder}
          maxLength={7}
          accessibilityLabel="Football season"
        />

        {errors.season && <Text style={styles.errorText}>{errors.season}</Text>}

        <Text style={styles.helpText}>
          The current season is automatically suggested. You can change it if
          required.
        </Text>

        <Text style={styles.requiredText}>* Required fields</Text>
      </View>

      {/* ==================================
          REGISTRATION ERROR
          ================================== */}

      <TeamVenuePicker venues={activeClubVenues} homeIds={homeIds} defaultId={defaultId} onChange={(ids, id) => { setHomeIds(ids); setDefaultId(id); }} clubId={activeClub.id} />

      {registrationError !== "" && (
        <View style={styles.errorMessage}>
          <Text style={styles.registrationErrorText}>{registrationError}</Text>
        </View>
      )}

      {/* ==================================
          ACTION BUTTONS
          ================================== */}

      <ActionButton
        label="Create Team"
        onPress={handleCreateTeam}
        variant="primary"
        clubId={activeClub.id}
      />

      <ActionButton
        label="Cancel"
        onPress={handleReturnToDashboard}
        variant="neutral"
      />

      <Text style={styles.footer}>MatchVote Development Version</Text>
    </ScrollView>
  );
}

// ==========================================
// DYNAMIC TEAM REGISTRATION STYLING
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

    icon: {
      fontSize: 52,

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

    subtitle: {
      fontSize: fontSize.md,

      color: theme.secondaryText,

      textAlign: "center",

      lineHeight: 24,

      marginBottom: spacing.xl,
    },

    // ======================================
    // REGISTRATION SUCCESS
    // ======================================

    successIconContainer: {
      width: 85,

      height: 85,

      backgroundColor: theme.successBackground,

      borderRadius: radius.full,

      alignItems: "center",

      justifyContent: "center",

      alignSelf: "center",

      marginBottom: spacing.xl,
    },

    successIcon: {
      fontSize: 42,

      fontWeight: "bold",

      color: theme.success,
    },

    // ======================================
    // SELECTED CLUB BRANDING
    // ======================================

    clubCard: {
      backgroundColor: theme.primary,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: radius.lg,

      padding: spacing.xl,

      marginBottom: spacing.xl,

      alignItems: "center",
    },

    clubLabel: {
      fontSize: fontSize.sm,

      color: theme.onPrimary,

      marginBottom: spacing.sm,
    },

    clubName: {
      fontSize: fontSize.xl,

      fontWeight: "bold",

      color: theme.onPrimary,

      textAlign: "center",

      marginBottom: spacing.sm,
    },

    clubReference: {
      fontSize: fontSize.sm,

      color: theme.onPrimary,

      letterSpacing: 1,
    },

    // ======================================
    // FORM CARD
    // ======================================

    card: {
      backgroundColor: theme.surface,

      borderRadius: radius.lg,

      borderWidth: 1,

      borderColor: theme.border,

      padding: spacing.xl,

      marginBottom: spacing.lg,
    },

    label: {
      color: theme.text,

      fontSize: fontSize.sm,

      fontWeight: "600",

      marginTop: spacing.md,

      marginBottom: spacing.sm,
    },

    input: {
      backgroundColor: theme.background,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: radius.md,

      padding: spacing.lg,

      fontSize: fontSize.md,

      color: theme.text,

      marginBottom: spacing.sm,

      minHeight: 52,
    },

    // ======================================
    // VALIDATION ERRORS
    // ======================================

    inputError: {
      borderColor: theme.danger,

      borderWidth: 2,
    },

    errorText: {
      color: theme.danger,

      fontSize: fontSize.sm,

      marginBottom: spacing.md,

      lineHeight: 20,
    },

    errorMessage: {
      backgroundColor: theme.dangerBackground,

      borderRadius: radius.md,

      padding: spacing.lg,

      marginBottom: spacing.md,
    },

    registrationErrorText: {
      color: theme.danger,

      fontSize: fontSize.sm,

      lineHeight: 22,
    },

    helpText: {
      fontSize: fontSize.xs,

      color: theme.secondaryText,

      lineHeight: 18,

      marginBottom: spacing.md,
    },

    // ======================================
    // AGE GROUP DROPDOWN
    // ======================================

    dropdown: {
      backgroundColor: theme.background,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: radius.md,

      padding: spacing.lg,

      flexDirection: "row",

      alignItems: "center",

      justifyContent: "space-between",

      marginBottom: spacing.sm,

      minHeight: 52,
    },

    dropdownText: {
      fontSize: fontSize.md,

      color: theme.text,

      flex: 1,
    },

    placeholder: {
      color: theme.placeholder,
    },

    dropdownArrow: {
      fontSize: fontSize.xs,

      color: theme.secondaryText,

      marginLeft: spacing.sm,
    },

    optionsContainer: {
      backgroundColor: theme.surface,

      borderRadius: radius.md,

      borderWidth: 1,

      borderColor: theme.border,

      overflow: "hidden",

      marginBottom: spacing.md,
    },

    option: {
      padding: spacing.lg,

      borderBottomWidth: 1,

      borderBottomColor: theme.border,

      flexDirection: "row",

      alignItems: "center",

      justifyContent: "space-between",

      minHeight: layout.buttonMinHeight,
    },

    // Selected options use the club's
    // primary colour and contrasting text.

    selectedOption: {
      backgroundColor: theme.primary,
    },

    optionText: {
      fontSize: fontSize.md,

      color: theme.text,
    },

    selectedOptionText: {
      color: theme.onPrimary,

      fontWeight: "600",
    },

    checkmark: {
      color: theme.onPrimary,

      fontWeight: "bold",

      fontSize: fontSize.lg,
    },

    requiredText: {
      color: theme.secondaryText,

      fontSize: fontSize.xs,

      marginTop: spacing.md,
    },

    // ======================================
    // REGISTERED TEAM DETAILS
    // ======================================

    detail: {
      fontSize: fontSize.lg,

      fontWeight: "600",

      color: theme.text,

      marginBottom: spacing.sm,
    },

    separator: {
      height: 1,

      backgroundColor: theme.border,

      marginVertical: spacing.sm,
    },

    // Status colours remain independent
    // of the club's branding.

    activeBadge: {
      backgroundColor: theme.successBackground,

      borderRadius: radius.full,

      paddingHorizontal: spacing.md,

      paddingVertical: spacing.sm,

      alignSelf: "flex-start",

      marginBottom: spacing.sm,
    },

    activeText: {
      color: theme.success,

      fontSize: fontSize.sm,

      fontWeight: "bold",
    },

    // ======================================
    // TEAM JOINING CODE
    // ======================================

    // Use the club's secondary colour
    // to highlight the joining code.

    joiningCodeCard: {
      backgroundColor: theme.secondary,

      borderRadius: radius.lg,

      padding: spacing.xl,

      alignItems: "center",

      marginBottom: spacing.xl,
    },

    joiningCodeLabel: {
      fontSize: fontSize.md,

      fontWeight: "600",

      color: theme.onSecondary,

      marginBottom: spacing.lg,
    },

    joiningCode: {
      fontSize: fontSize.display,

      fontWeight: "bold",

      letterSpacing: 4,

      color: theme.onSecondary,

      marginBottom: spacing.lg,

      textAlign: "center",
    },

    joiningCodeDescription: {
      fontSize: fontSize.sm,

      color: theme.onSecondary,

      textAlign: "center",

      lineHeight: 22,
    },

    // ======================================
    // DEVELOPMENT NOTICE
    // ======================================

    notice: {
      backgroundColor: theme.surfaceSecondary,

      borderRadius: radius.md,

      padding: spacing.lg,

      marginBottom: spacing.md,
    },

    noticeText: {
      color: theme.secondaryText,

      fontSize: fontSize.xs,

      lineHeight: 21,
    },

    footer: {
      color: theme.secondaryText,

      fontSize: fontSize.xs,

      textAlign: "center",

      marginTop: spacing.xxl,
    },
  });
}
