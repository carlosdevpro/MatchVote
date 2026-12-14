import { useLocalSearchParams, useRouter } from "expo-router";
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

import { useClubs } from "../context/ClubContext";
import { usePlayers } from "../context/PlayerContext";

import { useAppTheme } from "../hooks/useAppTheme";
import { useLocale } from "../hooks/useLocale";

import { capitaliseWords, formatDateInput } from "../lib/formatting";

import {
  getPlayerFullName,
  hasPlayerValidationErrors,
  validatePlayerInput,
} from "../lib/players";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

import type {
  PlayerPosition,
  PlayerValidationErrors,
  TeamPlayer,
  UpdatePlayerInput,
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
// REGIONAL DATE FORMATTING
// ==========================================

// Convert a stored ISO date into the user's
// preferred regional date format.

function formatDateOfBirth(
  value: string | null,
  isAmericanEnglish: boolean,
): string {
  if (!value) {
    return "";
  }

  const [year, month, day] = value.split("-");

  return isAmericanEnglish
    ? `${month}/${day}/${year}`
    : `${day}/${month}/${year}`;
}

// Convert the entered date back into ISO format
// before validation and storage.

function parseDateOfBirth(
  value: string,
  isAmericanEnglish: boolean,
): string | null {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(trimmedValue)) {
    return "invalid";
  }

  const [first, second, year] = trimmedValue.split("/");

  const month = isAmericanEnglish ? first : second;
  const day = isAmericanEnglish ? second : first;

  return `${year}-${month}-${day}`;
}

// ==========================================
// EDIT PLAYER SCREEN
// ==========================================

export default function EditPlayerScreen() {
  const router = useRouter();

  const { playerId } = useLocalSearchParams<{
    playerId: string;
  }>();

  const { activeTeam } = useClubs();

  const { getPlayerById, updatePlayer } = usePlayers();

  const { t, isAmericanEnglish } = useLocale();

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  const player = typeof playerId === "string" ? getPlayerById(playerId) : null;

  // ========================================
  // PLAYER ACCESS VALIDATION
  // ========================================

  // Prevent editing a player who does not
  // belong to the currently selected team.

  if (!player || !activeTeam || player.teamId !== activeTeam.id) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>Player Not Available</Text>

        <Text style={styles.subtitle}>
          Select a valid player before editing their details.
        </Text>

        <ActionButton
          label={`Return to ${t.squad}`}
          onPress={() => router.dismissTo("/manage-players")}
          variant="neutral"
          clubId={clubId}
        />
      </ScrollView>
    );
  }

  // Archived players must be restored first.

  if (player.status === "archived") {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>Player Archived</Text>

        <Text style={styles.subtitle}>
          Restore this player before editing their details.
        </Text>

        <ActionButton
          label="Return to Player Profile"
          onPress={() => router.back()}
          variant="neutral"
          clubId={clubId}
        />
      </ScrollView>
    );
  }

  return (
    <EditPlayerForm
      key={player.id}
      player={player}
      teamName={activeTeam.name}
      ageGroup={activeTeam.ageGroup}
      clubId={clubId}
      theme={theme}
      shirtNumberLabel={t.shirtNumber}
      isAmericanEnglish={isAmericanEnglish}
      onSave={(input) => updatePlayer(player.id, input)}
      onBack={() => router.back()}
    />
  );
}

// ==========================================
// EDIT PLAYER FORM PROPERTIES
// ==========================================

interface EditPlayerFormProps {
  player: TeamPlayer;
  teamName: string;
  ageGroup: string;
  clubId?: string;
  theme: ThemeColours;
  shirtNumberLabel: string;
  isAmericanEnglish: boolean;
  onSave: (input: UpdatePlayerInput) => void;
  onBack: () => void;
}

// ==========================================
// EDIT PLAYER FORM
// ==========================================

function EditPlayerForm({
  player,
  teamName,
  ageGroup,
  clubId,
  theme,
  shirtNumberLabel,
  isAmericanEnglish,
  onSave,
  onBack,
}: EditPlayerFormProps) {
  const styles = createStyles(theme);

  // Keep the date format consistent throughout
  // the current editing session.

  const [useAmericanDateFormat] = useState(isAmericanEnglish);

  const dateFormat = useAmericanDateFormat ? "MM/DD/YYYY" : "DD/MM/YYYY";

  // ========================================
  // EXISTING PLAYER INFORMATION
  // ========================================

  const [firstName, setFirstName] = useState(player.firstName);

  const [lastName, setLastName] = useState(player.lastName);

  const [shirtNumber, setShirtNumber] = useState(
    player.shirtNumber?.toString() ?? "",
  );

  const [preferredPosition, setPreferredPosition] =
    useState<PlayerPosition | null>(player.preferredPosition);

  const [dateOfBirth, setDateOfBirth] = useState(
    formatDateOfBirth(player.dateOfBirth, useAmericanDateFormat),
  );

  // ========================================
  // FORM STATE
  // ========================================

  const [showPositions, setShowPositions] = useState(false);

  const [errors, setErrors] = useState<PlayerValidationErrors>({});

  const [errorMessage, setErrorMessage] = useState("");

  const [successMessage, setSuccessMessage] = useState("");

  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // ========================================
  // DETECT UNSAVED CHANGES
  // ========================================

  const hasChanges =
    firstName !== player.firstName ||
    lastName !== player.lastName ||
    shirtNumber !== (player.shirtNumber?.toString() ?? "") ||
    preferredPosition !== player.preferredPosition ||
    dateOfBirth !==
      formatDateOfBirth(player.dateOfBirth, useAmericanDateFormat);

  const initials =
    `${player.firstName.charAt(0)}${player.lastName.charAt(0)}`.toUpperCase();

  // ========================================
  // CLEAR FORM FEEDBACK
  // ========================================

  function clearFieldError(field: keyof PlayerValidationErrors) {
    setErrors((previousErrors) => ({
      ...previousErrors,
      [field]: undefined,
    }));

    setErrorMessage("");
    setSuccessMessage("");
    setConfirmDiscard(false);
  }

  // ========================================
  // RESET UNSAVED CHANGES
  // ========================================

  function handleReset() {
    setFirstName(player.firstName);
    setLastName(player.lastName);

    setShirtNumber(player.shirtNumber?.toString() ?? "");

    setPreferredPosition(player.preferredPosition);

    setDateOfBirth(
      formatDateOfBirth(player.dateOfBirth, useAmericanDateFormat),
    );

    setErrors({});
    setErrorMessage("");
    setSuccessMessage("");
    setShowPositions(false);
    setConfirmDiscard(false);
  }

  // ========================================
  // VALIDATE AND SAVE PLAYER DETAILS
  // ========================================

  function handleSave() {
    setErrorMessage("");
    setSuccessMessage("");
    setConfirmDiscard(false);

    const input: UpdatePlayerInput = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),

      shirtNumber: shirtNumber.trim() === "" ? null : Number(shirtNumber),

      preferredPosition,

      dateOfBirth: parseDateOfBirth(dateOfBirth, useAmericanDateFormat),
    };

    // Reuse the existing player validation
    // rather than creating separate rules.

    const validationErrors = validatePlayerInput({
      teamId: player.teamId,
      ...input,
    });

    // Ensure shirt numbers contain digits only.

    if (shirtNumber.trim() !== "" && !/^\d+$/.test(shirtNumber.trim())) {
      validationErrors.shirtNumber = "Enter a whole number between 1 and 99.";
    }

    if (input.dateOfBirth === "invalid") {
      validationErrors.dateOfBirth = `Enter a date using ${dateFormat}.`;
    }

    setErrors(validationErrors);

    if (hasPlayerValidationErrors(validationErrors)) {
      setErrorMessage("Please correct the highlighted information.");

      return;
    }

    try {
      onSave(input);

      // Keep the form consistent with the
      // normalised information being stored.

      setFirstName(capitaliseWords(input.firstName.replace(/\s+/g, " ")));

      setLastName(capitaliseWords(input.lastName.replace(/\s+/g, " ")));

      setShirtNumber(input.shirtNumber?.toString() ?? "");

      setDateOfBirth(
        formatDateOfBirth(input.dateOfBirth, useAmericanDateFormat),
      );

      setShowPositions(false);

      setSuccessMessage("Player details updated successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to update player details.",
      );
    }
  }

  // ========================================
  // RETURN TO PLAYER PROFILE
  // ========================================

  function handleBack() {
    if (hasChanges) {
      setConfirmDiscard(true);
      return;
    }

    onBack();
  }

  // ========================================
  // RENDER EDIT PLAYER FORM
  // ========================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* PLAYER HEADER */}

      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{initials}</Text>
        </View>

        <Text style={styles.title}>Edit Player Details</Text>

        <Text style={styles.playerName}>{getPlayerFullName(player)}</Text>

        <Text style={styles.subtitle}>
          {teamName} · {ageGroup}
        </Text>
      </View>

      {/* PERSONAL INFORMATION */}

      <View style={styles.formCard}>
        <Text style={styles.sectionTitle}>Personal Information</Text>

        <Text style={styles.label}>First Name *</Text>

        <TextInput
          style={[styles.input, errors.firstName && styles.invalidInput]}
          value={firstName}
          onChangeText={(value) => {
            setFirstName(capitaliseWords(value));
            clearFieldError("firstName");
          }}
          placeholder="Enter first name"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="words"
          maxLength={50}
          accessibilityLabel="First name"
        />

        {errors.firstName && (
          <Text style={styles.fieldError}>{errors.firstName}</Text>
        )}

        <Text style={styles.label}>Last Name *</Text>

        <TextInput
          style={[styles.input, errors.lastName && styles.invalidInput]}
          value={lastName}
          onChangeText={(value) => {
            setLastName(capitaliseWords(value));
            clearFieldError("lastName");
          }}
          placeholder="Enter last name"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="words"
          maxLength={50}
          accessibilityLabel="Last name"
        />

        {errors.lastName && (
          <Text style={styles.fieldError}>{errors.lastName}</Text>
        )}

        <Text style={styles.label}>Date of Birth (Optional)</Text>

        <TextInput
          style={[styles.input, errors.dateOfBirth && styles.invalidInput]}
          value={dateOfBirth}
          onChangeText={(value) => {
            setDateOfBirth(formatDateInput(value));
            clearFieldError("dateOfBirth");
          }}
          placeholder={dateFormat}
          placeholderTextColor={theme.placeholder}
          maxLength={10}
          accessibilityLabel="Date of birth"
        />

        {errors.dateOfBirth && (
          <Text style={styles.fieldError}>{errors.dateOfBirth}</Text>
        )}

        <Text style={styles.helpText}>
          Date of birth is optional. Only record personal information where
          necessary.
        </Text>
      </View>

      {/* FOOTBALL INFORMATION */}

      <View style={styles.formCard}>
        <Text style={styles.sectionTitle}>Playing Information</Text>

        <Text style={styles.label}>{shirtNumberLabel} (Optional)</Text>

        <TextInput
          style={[styles.input, errors.shirtNumber && styles.invalidInput]}
          value={shirtNumber}
          onChangeText={(value) => {
            setShirtNumber(value);
            clearFieldError("shirtNumber");
          }}
          placeholder="1–99"
          placeholderTextColor={theme.placeholder}
          keyboardType="number-pad"
          maxLength={3}
          accessibilityLabel={shirtNumberLabel}
        />

        {errors.shirtNumber && (
          <Text style={styles.fieldError}>{errors.shirtNumber}</Text>
        )}

        <Text style={styles.label}>Preferred Position</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            expanded: showPositions,
          }}
          onPress={() => setShowPositions(!showPositions)}
          style={styles.dropdown}
        >
          <Text style={styles.dropdownText}>
            {
              positions.find((position) => position.value === preferredPosition)
                ?.label
            }
          </Text>

          <Text style={styles.dropdownText}>{showPositions ? "▲" : "▼"}</Text>
        </Pressable>

        {showPositions && (
          <View style={styles.dropdownMenu}>
            {positions.map((position) => (
              <Pressable
                key={position.value ?? "none"}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: preferredPosition === position.value,
                }}
                onPress={() => {
                  setPreferredPosition(position.value);
                  setShowPositions(false);
                  clearFieldError("preferredPosition");
                }}
                style={[
                  styles.positionOption,
                  preferredPosition === position.value &&
                    styles.selectedPosition,
                ]}
              >
                <Text style={styles.dropdownText}>{position.label}</Text>

                {preferredPosition === position.value && (
                  <Text style={styles.checkmark}>✓</Text>
                )}
              </Pressable>
            ))}
          </View>
        )}

        {errors.preferredPosition && (
          <Text style={styles.fieldError}>{errors.preferredPosition}</Text>
        )}
      </View>

      {/* PERMANENT PLAYER REGISTRATION NUMBER */}

      <View style={styles.referenceCard}>
        <Text style={styles.sectionTitle}>
          🔒 Permanent Registration Number
        </Text>

        <Text selectable style={styles.reference}>
          {player.registrationNumber}
        </Text>

        <Text style={styles.helpText}>
          This registration number is permanent and cannot be changed. It
          remains with the player across all teams, clubs and seasons. Updating
          player details does not change their registration number.
        </Text>
      </View>

      {/* SAVE FEEDBACK */}

      {errorMessage !== "" && (
        <View accessibilityLiveRegion="polite" style={styles.errorCard}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      )}

      {successMessage !== "" && (
        <View accessibilityLiveRegion="polite" style={styles.successCard}>
          <Text style={styles.successText}>✓ {successMessage}</Text>
        </View>
      )}

      {/* FORM ACTIONS */}

      <View style={styles.actions}>
        <ActionButton
          label="Save Changes"
          onPress={handleSave}
          clubId={clubId}
          disabled={!hasChanges}
        />

        <ActionButton
          label="Reset Changes"
          onPress={handleReset}
          variant="neutral"
          clubId={clubId}
          disabled={!hasChanges}
        />

        <ActionButton
          label="Return to Player Profile"
          onPress={handleBack}
          variant="neutral"
          clubId={clubId}
        />
      </View>

      {/* UNSAVED CHANGES CONFIRMATION */}

      {confirmDiscard && (
        <View style={styles.warningCard}>
          <Text style={styles.sectionTitle}>Unsaved Changes</Text>

          <Text style={styles.helpText}>
            You have unsaved changes. Are you sure you want to leave without
            saving?
          </Text>

          <ActionButton
            label="Discard Changes"
            onPress={onBack}
            variant="danger"
            clubId={clubId}
          />

          <ActionButton
            label="Continue Editing"
            onPress={() => setConfirmDiscard(false)}
            variant="neutral"
            clubId={clubId}
          />
        </View>
      )}

      {/* DEVELOPMENT NOTICE */}

      {__DEV__ && (
        <Text style={styles.footer}>
          Development version — changes are stored temporarily during this
          session.
        </Text>
      )}
    </ScrollView>
  );
}

// ==========================================
// DYNAMIC THEME STYLES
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
      gap: spacing.lg,
    },

    header: {
      alignItems: "center",
      gap: spacing.sm,
      marginBottom: spacing.md,
    },

    avatar: {
      width: 85,
      height: 85,
      borderRadius: radius.full,
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.sm,
    },

    initials: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.onPrimary,
    },

    title: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },

    playerName: {
      fontSize: fontSize.xl,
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

    formCard: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },

    sectionTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.sm,
    },

    label: {
      fontSize: fontSize.sm,
      fontWeight: "600",
      color: theme.text,
      marginTop: spacing.sm,
    },

    input: {
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
      fontSize: fontSize.md,
      color: theme.text,
      minHeight: 48,
    },

    invalidInput: {
      borderColor: theme.danger,
    },

    fieldError: {
      fontSize: fontSize.xs,
      color: theme.danger,
      lineHeight: 18,
    },

    helpText: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 21,
    },

    dropdown: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
      minHeight: 48,
    },

    dropdownText: {
      fontSize: fontSize.md,
      color: theme.text,
    },

    dropdownMenu: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.sm,
      gap: spacing.xs,
    },

    positionOption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: spacing.md,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: theme.border,
      minHeight: 44,
    },

    selectedPosition: {
      backgroundColor: theme.surfaceSecondary,
      borderColor: theme.primary,
    },

    checkmark: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.primary,
    },

    referenceCard: {
      backgroundColor: theme.surfaceSecondary,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },

    reference: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
    },

    actions: {
      gap: spacing.md,
    },

    errorCard: {
      backgroundColor: theme.dangerBackground,
      borderWidth: 1,
      borderColor: theme.danger,
      borderRadius: radius.md,
      padding: spacing.lg,
    },

    errorText: {
      color: theme.danger,
      fontSize: fontSize.sm,
      fontWeight: "600",
      lineHeight: 22,
    },

    successCard: {
      backgroundColor: theme.successBackground,
      borderWidth: 1,
      borderColor: theme.success,
      borderRadius: radius.md,
      padding: spacing.lg,
    },

    successText: {
      color: theme.success,
      fontSize: fontSize.sm,
      fontWeight: "600",
      lineHeight: 22,
    },

    warningCard: {
      backgroundColor: theme.warningBackground,
      borderWidth: 1,
      borderColor: theme.warning,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },

    footer: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      textAlign: "center",
      lineHeight: 18,
      marginTop: spacing.lg,
    },
  });
}
