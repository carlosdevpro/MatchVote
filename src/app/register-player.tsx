// ==========================================
// MATCHVOTE PLAYER REGISTRATION SCREEN
// ==========================================

import * as Clipboard from "expo-clipboard";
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
import { usePlayers } from "../context/PlayerContext";
import { useAppTheme } from "../hooks/useAppTheme";

import { capitaliseWords, formatDateInput } from "../lib/formatting";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

import {
  getPlayerFullName,
  hasPlayerValidationErrors,
  validatePlayerInput,
} from "../lib/players";

import type {
  CreatePlayerInput,
  PlayerPosition,
  PlayerValidationErrors,
  TeamPlayer,
} from "../types";

// ==========================================
// AVAILABLE PLAYING POSITIONS
// ==========================================

const positions: {
  label: string;
  value: PlayerPosition | null;
}[] = [
  { label: "Not specified", value: null },
  { label: "Goalkeeper", value: "goalkeeper" },
  { label: "Defender", value: "defender" },
  { label: "Midfielder", value: "midfielder" },
  { label: "Forward", value: "forward" },
];

// ==========================================
// CONVERT UK DATE TO DATABASE FORMAT
// ==========================================

// Converts DD/MM/YYYY into YYYY-MM-DD.

function convertDateOfBirth(value: string): string | null {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const match = trimmedValue.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (!match) {
    return "invalid";
  }

  const [, day, month, year] = match;

  return `${year}-${month}-${day}`;
}

// ==========================================
// REGISTRATION SCREEN
// ==========================================

export default function RegisterPlayerScreen() {
  const router = useRouter();

  const { activeClub, activeTeam } = useClubs();

  const { registerPlayer } = usePlayers();

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  // ========================================
  // FORM STATE
  // ========================================

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [shirtNumber, setShirtNumber] = useState("");

  const [preferredPosition, setPreferredPosition] =
    useState<PlayerPosition | null>(null);

  const [dateOfBirth, setDateOfBirth] = useState("");

  const [showPositions, setShowPositions] = useState(false);

  const [errors, setErrors] = useState<PlayerValidationErrors>({});

  const [errorMessage, setErrorMessage] = useState("");

  const [registeredPlayer, setRegisteredPlayer] = useState<TeamPlayer | null>(
    null,
  );

  // Registration number clipboard feedback.

  const [copyMessage, setCopyMessage] = useState("");

  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Check whether information has been entered.
  const hasChanges =
    firstName.trim() !== "" ||
    lastName.trim() !== "" ||
    shirtNumber.trim() !== "" ||
    preferredPosition !== null ||
    dateOfBirth.trim() !== "";

  // ========================================
  // RESET REGISTRATION FORM
  // ========================================

  function resetForm() {
    setFirstName("");
    setLastName("");
    setShirtNumber("");
    setPreferredPosition(null);
    setDateOfBirth("");
    setErrors({});
    setErrorMessage("");
    setShowPositions(false);
    setRegisteredPlayer(null);
    setCopyMessage("");
    setConfirmDiscard(false);
  }

  // ========================================
  // REGISTER PLAYER
  // ========================================

  function handleRegisterPlayer() {
    if (!activeTeam) {
      setErrorMessage("No active team selected.");
      return;
    }

    setErrorMessage("");
    setConfirmDiscard(false);

    const input: CreatePlayerInput = {
      teamId: activeTeam.id,
      firstName,
      lastName,

      shirtNumber: shirtNumber.trim() === "" ? null : Number(shirtNumber),

      preferredPosition,

      dateOfBirth: convertDateOfBirth(dateOfBirth),
    };

    // Validate the information entered.
    const validationErrors = validatePlayerInput(input);

    // Require a conventional whole-number shirt entry.
    if (shirtNumber.trim() !== "" && !/^\d+$/.test(shirtNumber.trim())) {
      validationErrors.shirtNumber = "Enter a whole number between 1 and 99.";
    }

    // Provide a UK-specific date format message.
    if (input.dateOfBirth === "invalid") {
      validationErrors.dateOfBirth = "Enter the date as DD/MM/YYYY.";
    }

    setErrors(validationErrors);

    if (hasPlayerValidationErrors(validationErrors)) {
      return;
    }

    try {
      // Temporary creator reference.
      // Replaced by authenticated user ID later.
      const newPlayer = registerPlayer(input, "demo-user");

      setRegisteredPlayer(newPlayer);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to register this player.",
      );
    }
  }

  // ========================================
  // RETURN TO TEAM DASHBOARD
  // ========================================

  // ========================================
  // COPY PLAYER REGISTRATION NUMBER
  // ========================================

  async function handleCopyRegistrationNumber(): Promise<void> {
    if (!registeredPlayer) {
      return;
    }

    setCopyMessage("");

    try {
      const copied = await Clipboard.setStringAsync(
        registeredPlayer.registrationNumber,
      );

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
  function handleReturn() {
    if (hasChanges && !registeredPlayer) {
      setConfirmDiscard(true);
      return;
    }

    router.dismissTo("/manage-players");
  }

  // ========================================
  // NO ACTIVE TEAM
  // ========================================

  if (!activeTeam) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <View style={styles.card}>
          <Text style={styles.heading}>No Team Selected</Text>

          <Text style={styles.description}>
            Select an active team before registering a player.
          </Text>

          <ActionButton
            label="Return to Club Dashboard"
            onPress={() => router.dismissTo("/club-dashboard")}
            variant="neutral"
          />
        </View>
      </ScrollView>
    );
  }

  // ========================================
  // SUCCESSFUL REGISTRATION SCREEN
  // ========================================

  if (registeredPlayer) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <View style={styles.header}>
          <ClubLogo clubId={clubId} clubName={activeClub?.name} size={85} />

          <Text style={styles.heading}>Player Registered</Text>

          <Text style={styles.description}>
            {activeTeam.ageGroup} {activeTeam.name}
          </Text>
        </View>

        <View style={styles.successCard}>
          <Text style={styles.successIcon}>✓</Text>

          <Text style={styles.successTitle}>Registration Successful</Text>

          <Text style={styles.playerName}>
            {getPlayerFullName(registeredPlayer)}
          </Text>

          <Text style={styles.description}>
            This player has been added to your team.
          </Text>

          <View style={styles.separator} />

          <Text style={styles.label}>
            Permanent MatchVote Registration Number
          </Text>

          <Text style={styles.playerReference} selectable>
            {registeredPlayer.registrationNumber}
          </Text>

          <ActionButton
            label="Copy Registration Number"
            onPress={handleCopyRegistrationNumber}
            variant="neutral"
            clubId={clubId}
          />

          {copyMessage !== "" && (
            <Text style={styles.helpText}>{copyMessage}</Text>
          )}

          <Text style={styles.helpText}>
            This registration number belongs to the player throughout their
            MatchVote history, regardless of which team or club they represent.
          </Text>

          <Text style={styles.helpText}>
            Keep this number for future registrations. Additional team
            memberships will require appropriate approval.
          </Text>
        </View>

        <ActionButton
          label="Register Another Player"
          onPress={resetForm}
          variant="primary"
          clubId={clubId}
        />

        <ActionButton
          label="Return to Team Dashboard"
          onPress={() => router.dismissTo("/manage-players")}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ========================================
  // PLAYER REGISTRATION FORM
  // ========================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* TEAM HEADER */}

      <View style={styles.header}>
        <ClubLogo clubId={clubId} clubName={activeClub?.name} size={85} />

        <Text style={styles.heading}>Register a Player</Text>

        <Text style={styles.teamName}>
          {activeTeam.ageGroup} {activeTeam.name}
        </Text>

        <Text style={styles.description}>Season {activeTeam.season}</Text>
      </View>

      {/* PLAYER INFORMATION */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Player Information</Text>

        <Text style={styles.description}>
          Enter the player's details below. Fields marked with * are required.
        </Text>

        {/* FIRST NAME */}

        <Text style={styles.label}>First name *</Text>

        <TextInput
          accessibilityLabel="First name"
          style={[styles.input, errors.firstName && styles.inputError]}
          value={firstName}
          onChangeText={(value) => {
            setFirstName(capitaliseWords(value));
            setErrors((previous) => ({
              ...previous,
              firstName: undefined,
            }));
          }}
          placeholder="Enter first name"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="words"
          maxLength={50}
        />

        {errors.firstName && (
          <Text style={styles.errorText}>{errors.firstName}</Text>
        )}

        {/* LAST NAME */}

        <Text style={styles.label}>Last name *</Text>

        <TextInput
          accessibilityLabel="Last name"
          style={[styles.input, errors.lastName && styles.inputError]}
          value={lastName}
          onChangeText={(value) => {
            setLastName(capitaliseWords(value));
            setErrors((previous) => ({
              ...previous,
              lastName: undefined,
            }));
          }}
          placeholder="Enter last name"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="words"
          maxLength={50}
        />

        {errors.lastName && (
          <Text style={styles.errorText}>{errors.lastName}</Text>
        )}

        {/* SHIRT NUMBER */}

        <Text style={styles.label}>Shirt number (optional)</Text>

        <TextInput
          accessibilityLabel="Shirt number"
          style={[styles.input, errors.shirtNumber && styles.inputError]}
          value={shirtNumber}
          onChangeText={(value) => {
            setShirtNumber(value);
            setErrors((previous) => ({
              ...previous,
              shirtNumber: undefined,
            }));
          }}
          placeholder="Enter shirt number"
          placeholderTextColor={theme.placeholder}
          keyboardType="number-pad"
          maxLength={3}
        />

        {errors.shirtNumber && (
          <Text style={styles.errorText}>{errors.shirtNumber}</Text>
        )}

        {/* PREFERRED POSITION */}

        <Text style={styles.label}>Preferred position (optional)</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Select preferred position"
          accessibilityState={{
            expanded: showPositions,
          }}
          onPress={() => setShowPositions((previous) => !previous)}
          style={styles.dropdown}
        >
          <Text style={styles.dropdownText}>
            {positions.find((position) => position.value === preferredPosition)
              ?.label ?? "Select position"}
          </Text>

          <Text style={styles.dropdownArrow}>{showPositions ? "▲" : "▼"}</Text>
        </Pressable>

        {showPositions && (
          <View style={styles.dropdownOptions}>
            {positions.map((position) => (
              <Pressable
                key={position.value ?? "none"}
                accessibilityRole="button"
                accessibilityState={{
                  selected: preferredPosition === position.value,
                }}
                onPress={() => {
                  setPreferredPosition(position.value);
                  setShowPositions(false);
                  setErrors((previous) => ({
                    ...previous,
                    preferredPosition: undefined,
                  }));
                }}
                style={[
                  styles.dropdownOption,
                  preferredPosition === position.value && styles.selectedOption,
                ]}
              >
                <Text style={styles.dropdownText}>{position.label}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {errors.preferredPosition && (
          <Text style={styles.errorText}>{errors.preferredPosition}</Text>
        )}

        {/* DATE OF BIRTH */}

        <Text style={styles.label}>Date of birth (optional)</Text>

        <TextInput
          accessibilityLabel="Date of birth"
          style={[styles.input, errors.dateOfBirth && styles.inputError]}
          value={dateOfBirth}
          onChangeText={(value) => {
            setDateOfBirth(formatDateInput(value));
            setErrors((previous) => ({
              ...previous,
              dateOfBirth: undefined,
            }));
          }}
          placeholder="DD/MM/YYYY"
          placeholderTextColor={theme.placeholder}
          maxLength={10}
          autoCorrect={false}
        />

        {errors.dateOfBirth && (
          <Text style={styles.errorText}>{errors.dateOfBirth}</Text>
        )}

        <Text style={styles.helpText}>
          Only collect a date of birth when needed. Use fictional information
          during testing.
        </Text>

        {/* GENERAL VALIDATION ERRORS */}

        {errors.teamId && <Text style={styles.errorText}>{errors.teamId}</Text>}

        {errorMessage !== "" && (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        {/* REGISTRATION BUTTON */}

        <View style={styles.buttonContainer}>
          <ActionButton
            label="Register Player"
            onPress={handleRegisterPlayer}
            variant="primary"
            clubId={clubId}
          />

          <ActionButton
            label="Clear Form"
            onPress={resetForm}
            variant="neutral"
            disabled={!hasChanges}
          />
        </View>
      </View>

      {/* UNSAVED CHANGES CONFIRMATION */}

      {confirmDiscard && (
        <View style={styles.warningCard}>
          <Text style={styles.sectionTitle}>Discard registration?</Text>

          <Text style={styles.description}>
            Any information entered will be lost.
          </Text>

          <ActionButton
            label="Discard and Return"
            onPress={() => router.dismissTo("/manage-players")}
            variant="danger"
          />

          <ActionButton
            label="Continue Editing"
            onPress={() => setConfirmDiscard(false)}
            variant="neutral"
          />
        </View>
      )}

      {/* RETURN BUTTON */}

      <ActionButton
        label="Return to Players"
        onPress={handleReturn}
        variant="neutral"
      />

      {/* DEVELOPMENT NOTICE */}

      <View style={styles.noticeCard}>
        <Text style={styles.noticeTitle}>Development Mode</Text>

        <Text style={styles.helpText}>
          Player information is currently stored temporarily in memory.
          Permanent storage, authenticated permissions and player profile photos
          will be introduced later.
        </Text>
      </View>
    </ScrollView>
  );
}

// ==========================================
// SCREEN STYLING
// ==========================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },

    container: {
      width: "100%",
      maxWidth: layout.screenMaxWidth,
      alignSelf: "center",
      padding: spacing.lg,
      paddingBottom: spacing.xxxl,
      gap: spacing.md,
    },

    header: {
      alignItems: "center",
      paddingVertical: spacing.xl,
      gap: spacing.sm,
    },

    heading: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },

    teamName: {
      fontSize: fontSize.lg,
      fontWeight: "600",
      color: theme.primary,
      textAlign: "center",
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 22,
      textAlign: "center",
      marginBottom: spacing.sm,
    },

    card: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: theme.border,
      padding: spacing.xl,
    },

    sectionTitle: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.sm,
    },

    label: {
      fontSize: fontSize.sm,
      fontWeight: "600",
      color: theme.text,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },

    input: {
      minHeight: layout.buttonMinHeight,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      backgroundColor: theme.surfaceSecondary,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      fontSize: fontSize.md,
      color: theme.text,
    },

    inputError: {
      borderColor: theme.danger,
    },

    errorText: {
      fontSize: fontSize.sm,
      color: theme.danger,
      marginTop: spacing.xs,
      lineHeight: 20,
    },

    helpText: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      lineHeight: 20,
      marginTop: spacing.sm,
    },

    dropdown: {
      minHeight: layout.buttonMinHeight,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.surfaceSecondary,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
    },

    dropdownText: {
      fontSize: fontSize.md,
      color: theme.text,
    },

    dropdownArrow: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
    },

    dropdownOptions: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      marginTop: spacing.xs,
      overflow: "hidden",
    },

    dropdownOption: {
      padding: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },

    selectedOption: {
      backgroundColor: theme.surfaceSecondary,
    },

    buttonContainer: {
      marginTop: spacing.xl,
      gap: spacing.sm,
    },

    errorCard: {
      backgroundColor: theme.dangerBackground,
      borderRadius: radius.md,
      padding: spacing.md,
      marginTop: spacing.md,
    },

    warningCard: {
      backgroundColor: theme.warningBackground,
      borderWidth: 1,
      borderColor: theme.warning,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },

    successCard: {
      backgroundColor: theme.successBackground,
      borderWidth: 1,
      borderColor: theme.success,
      borderRadius: radius.lg,
      padding: spacing.xl,
      alignItems: "center",
    },

    successIcon: {
      fontSize: fontSize.display,
      fontWeight: "bold",
      color: theme.success,
      marginBottom: spacing.md,
    },

    successTitle: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.success,
      textAlign: "center",
      marginBottom: spacing.md,
    },

    playerName: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
      marginBottom: spacing.sm,
    },

    playerReference: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.md,
    },

    separator: {
      width: "100%",
      height: 1,
      backgroundColor: theme.border,
      marginVertical: spacing.md,
    },

    noticeCard: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.md,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: theme.border,
    },

    noticeTitle: {
      fontSize: fontSize.sm,
      fontWeight: "bold",
      color: theme.text,
    },
  });
}
