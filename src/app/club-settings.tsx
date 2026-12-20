import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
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
import ClubVenues from "../components/ClubVenues";
import { useClubs } from "../context/ClubContext";
import { useAppTheme } from "../hooks/useAppTheme";

import {
  defaultBranding,
  fontSize,
  getContrastText,
  isValidHexColour,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

// =====================================
// MATCHVOTE - CLUB SETTINGS
// =====================================

// Available preset colours.

const colourPresets = [
  "#2563EB", // Blue
  "#1E3A8A", // Dark blue
  "#DC2626", // Red
  "#991B1B", // Dark red
  "#166534", // Green
  "#FACC15", // Yellow
  "#EA580C", // Orange
  "#7E22CE", // Purple
  "#EC4899", // Pink
  "#0F172A", // Navy
  "#000000", // Black
  "#FFFFFF", // White
];

// =====================================
// CLUB SETTINGS SCREEN
// =====================================

export default function ClubSettingsScreen() {
  const router = useRouter();

  const { activeClub } = useClubs();

  const { theme, getClubBranding, updateClubBranding } = useAppTheme(
    activeClub?.id,
  );

  const styles = createStyles(theme);

  // Prevent settings being edited without a club.

  if (!activeClub) {
    return (
      <View style={styles.screen}>
        <View style={styles.container}>
          <Text style={styles.heading}>No club selected</Text>

          <Text style={styles.description}>
            Please select a club before editing its settings.
          </Text>

          <ActionButton
            label="Return to Dashboard"
            onPress={() => router.replace("/club-dashboard")}
          />
        </View>
      </View>
    );
  }

  // Load the selected club's existing branding.
  // The key resets the form when switching clubs.

  return (
    <BrandingForm
      key={activeClub.id}
      clubId={activeClub.id}
      clubName={activeClub.name}
      initialPrimary={getClubBranding(activeClub.id).primaryColour}
      initialSecondary={getClubBranding(activeClub.id).secondaryColour}
      initialLogo={getClubBranding(activeClub.id).logoUri ?? null}
      theme={theme}
      onSave={(primaryColour, secondaryColour, logoUri) => {
        updateClubBranding(activeClub.id, {
          primaryColour,
          secondaryColour,
          logoUri,
        });
      }}
      onBack={() => router.replace("/club-dashboard")}
    />
  );
}

// =====================================
// BRANDING FORM PROPERTIES
// =====================================

type BrandingFormProps = {
  clubId: string;
  clubName: string;
  initialPrimary: string;
  initialSecondary: string;
  initialLogo: string | null;
  theme: ThemeColours;
  onSave: (
    primaryColour: string,
    secondaryColour: string,
    logoUri: string | null,
  ) => void;
  onBack: () => void;
};

// =====================================
// BRANDING FORM
// =====================================

function BrandingForm({
  clubId,
  clubName,
  initialPrimary,
  initialSecondary,
  initialLogo,
  theme,
  onSave,
  onBack,
}: BrandingFormProps) {
  const styles = createStyles(theme);

  // Store draft colours independently.
  // Changes are not applied until saved.

  const [primaryColour, setPrimaryColour] = useState(initialPrimary);

  const [secondaryColour, setSecondaryColour] = useState(initialSecondary);

  const [savedPrimary, setSavedPrimary] = useState(initialPrimary);

  const [savedSecondary, setSavedSecondary] = useState(initialSecondary);

  // Draft and saved club logos.

  const [logoUri, setLogoUri] =
    useState<string | null>(initialLogo);

  const [savedLogo, setSavedLogo] =
    useState<string | null>(initialLogo);

  const [isPickingLogo, setIsPickingLogo] =
    useState(false);

  const [successMessage, setSuccessMessage] = useState("");

  const [errorMessage, setErrorMessage] = useState("");

  // =====================================
  // COLOUR VALIDATION
  // =====================================

  const primaryValid = isValidHexColour(primaryColour);

  const secondaryValid = isValidHexColour(secondaryColour);

  const canSave = primaryValid && secondaryValid && !isPickingLogo;

  const hasChanges =
    primaryColour.toUpperCase() !== savedPrimary.toUpperCase() ||
    secondaryColour.toUpperCase() !== savedSecondary.toUpperCase() ||
    logoUri !== savedLogo;

  // Use saved colours when a draft HEX code is invalid.

  const previewPrimary = primaryValid ? primaryColour : savedPrimary;

  const previewSecondary = secondaryValid ? secondaryColour : savedSecondary;

  // Calculate readable contrasting text colours.

  const primaryText = getContrastText(previewPrimary);

  const secondaryText = getContrastText(previewSecondary);

  // =====================================
  // UPDATE DRAFT COLOURS
  // =====================================

  const changePrimary = (value: string) => {
    setPrimaryColour(value.toUpperCase());
    setSuccessMessage("");
    setErrorMessage("");
  };

  const changeSecondary = (value: string) => {
    setSecondaryColour(value.toUpperCase());
    setSuccessMessage("");
    setErrorMessage("");
  };

  // =====================================
  // SAVE BRANDING
  // =====================================

  // =====================================
  // SELECT CLUB LOGO
  // =====================================

  const handlePickLogo = async () => {
    if (isPickingLogo) return;

    setIsPickingLogo(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: false,
          allowsMultipleSelection: false,
          quality: 1,
        });

      // The user cancelled image selection.

      if (result.canceled) {
        return;
      }

      const asset = result.assets[0];

      if (!asset || !asset.uri) {
        throw new Error("No valid image was selected.");
      }

      // Supported logo image formats.

      const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
      ];

      const mimeType =
        asset.mimeType || asset.file?.type;

      const fileName =
        asset.fileName || asset.file?.name || "";

      const validExtension =
        /\.(png|jpe?g|webp)$/i.test(fileName);

      if (
        mimeType
          ? !allowedTypes.includes(mimeType.toLowerCase())
          : !validExtension
      ) {
        throw new Error(
          "Please select a PNG, JPEG or WebP image."
        );
      }

      // Maximum permitted image size: 5 MB.

      const maxFileSize = 5 * 1024 * 1024;

      const fileSize =
        asset.fileSize ?? asset.file?.size;

      if (fileSize === undefined) {
        throw new Error(
          "Unable to verify the image size. Please select another image."
        );
      }

      if (fileSize > maxFileSize) {
        throw new Error(
          "Your club logo must be smaller than 5 MB."
        );
      }

      // Update the draft logo only.
      // Branding is not committed until Save is pressed.

      setLogoUri(asset.uri);

    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to select a club logo."
      );
    } finally {
      setIsPickingLogo(false);
    }
  };

  // =====================================
  // REMOVE DRAFT LOGO
  // =====================================

  const handleRemoveLogo = () => {
    setLogoUri(null);
    setSuccessMessage("");
    setErrorMessage("");
  };

  // =====================================
  // SAVE BRANDING
  // =====================================

  const handleSave = () => {
    if (!canSave) {
      setErrorMessage("Please enter valid HEX colours.");
      return;
    }

    try {
      const primary = primaryColour.toUpperCase();
      const secondary = secondaryColour.toUpperCase();

      onSave(primary, secondary, logoUri);

      setSavedPrimary(primary);
      setSavedSecondary(secondary);
      setSavedLogo(logoUri);

      setSuccessMessage("Club branding saved successfully.");

      setErrorMessage("");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to save club branding.",
      );
    }
  };

  // =====================================
  // RESET TO DEFAULT COLOURS
  // =====================================

  // Reset changes the draft only.
  // The administrator must save to apply it.

  const handleReset = () => {
    setPrimaryColour(defaultBranding.primaryColour);
    setSecondaryColour(defaultBranding.secondaryColour);

    setSuccessMessage("");
    setErrorMessage("");
  };

  // =====================================
  // FRONT END
  // =====================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.container}>
        {/* CLUB IDENTITY */}

        <View style={[styles.clubCard, { backgroundColor: previewPrimary }]}>
          <ClubLogo
            clubId={clubId}
            clubName={clubName}
            logoUri={logoUri}
            size={100}
            style={{ marginBottom: spacing.md }}
          />

          <Text style={[styles.clubName, { color: primaryText }]}>
            {clubName}
          </Text>

          <Text style={[styles.clubReference, { color: primaryText }]}>
            {clubId}
          </Text>
        </View>

        <Text style={styles.heading}>Club Settings</Text>

        <Text style={styles.description}>
          Manage your club's venues, appearance and branding.
        </Text>

        <ClubVenues clubId={clubId} />

        {/* CLUB LOGO MANAGEMENT */}

        <View style={styles.card}>
          <Text style={styles.sectionHeading}>
            Club logo
          </Text>

          <Text style={styles.description}>
            Personalise your club with your official badge.
          </Text>

          <View style={styles.logoPreview}>
            <ClubLogo
              clubId={clubId}
              clubName={clubName}
              logoUri={logoUri}
              size={120}
            />
          </View>

          <ActionButton
            label={
              isPickingLogo
                ? "Selecting image..."
                : logoUri
                  ? "Change Club Logo"
                  : "Upload Club Logo"
            }
            onPress={handlePickLogo}
            variant="primary"
            clubId={clubId}
            disabled={isPickingLogo}
          />

          {logoUri !== null && (
            <ActionButton
              label="Remove Club Logo"
              onPress={handleRemoveLogo}
              variant="danger"
              clubId={clubId}
              disabled={isPickingLogo}
            />
          )}

          <Text style={styles.logoHelpText}>
            PNG, JPEG or WebP. Maximum 5 MB.
          </Text>

          <Text style={styles.logoHelpText}>
            Logo changes are applied when you save your branding.
          </Text>
        </View>

        {/* PRIMARY COLOUR */}

        <ColourSelector
          title="Primary colour"
          description="Used for buttons, player selections and progress indicators."
          value={primaryColour}
          valid={primaryValid}
          previewColour={previewPrimary}
          onChange={changePrimary}
          theme={theme}
        />

        {/* SECONDARY COLOUR */}

        <ColourSelector
          title="Secondary colour"
          description="Used for navigation headers and secondary club elements."
          value={secondaryColour}
          valid={secondaryValid}
          previewColour={previewSecondary}
          onChange={changeSecondary}
          theme={theme}
        />

        {/* LIVE BRANDING PREVIEW */}

        <View style={styles.card}>
          <Text style={styles.sectionHeading}>Live branding preview</Text>

          <Text style={styles.description}>
            Preview your club's appearance before saving.
          </Text>

          <View style={styles.previewContainer}>
            {/* NAVIGATION HEADER */}

            <View
              style={[
                styles.previewHeader,
                { backgroundColor: previewSecondary },
              ]}
            >
              <Text
                style={[styles.previewHeaderText, { color: secondaryText }]}
              >
                Club Dashboard
              </Text>
            </View>

            <View style={styles.previewContent}>
              {/* CLUB CARD */}

              <View
                style={[
                  styles.previewClubCard,
                  { backgroundColor: previewPrimary },
                ]}
              >
                <ClubLogo
                  clubId={clubId}
                  clubName={clubName}
                  logoUri={logoUri}
                  size={64}
                  style={{ marginBottom: spacing.md }}
                />

                <Text style={[styles.previewClubName, { color: primaryText }]}>
                  {clubName}
                </Text>

                <Text style={[styles.previewTagline, { color: primaryText }]}>
                  Your team. Your game. Your journey.
                </Text>
              </View>

              {/* PRIMARY BUTTON PREVIEW */}

              <View
                style={[
                  styles.previewButton,
                  { backgroundColor: previewPrimary },
                ]}
              >
                <Text
                  style={[styles.previewButtonText, { color: primaryText }]}
                >
                  Register New Team
                </Text>
              </View>

              {/* SECONDARY BUTTON PREVIEW */}

              <View
                style={[
                  styles.previewButton,
                  { backgroundColor: previewSecondary },
                ]}
              >
                <Text
                  style={[styles.previewButtonText, { color: secondaryText }]}
                >
                  Manage Club Members
                </Text>
              </View>

              {/* PLAYER SELECTION PREVIEW */}

              <View
                style={[
                  styles.previewPlayer,
                  { backgroundColor: previewPrimary },
                ]}
              >
                <Text
                  style={[styles.previewButtonText, { color: primaryText }]}
                >
                  Selected player
                </Text>

                <Text
                  style={[styles.previewButtonText, { color: primaryText }]}
                >
                  ✓
                </Text>
              </View>

              {/* PARTICIPATION PREVIEW */}

              <Text style={styles.previewLabel}>
                Parent participation — 75%
              </Text>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: previewPrimary },
                  ]}
                />
              </View>
            </View>
          </View>
        </View>

        {/* UNSAVED CHANGES */}

        {hasChanges && (
          <View style={styles.warningCard}>
            <Text style={styles.warningText}>
              You have unsaved branding changes.
            </Text>
          </View>
        )}

        {/* SUCCESS MESSAGE */}

        {successMessage !== "" && (
          <View style={styles.successCard}>
            <Text style={styles.successText}>✓ {successMessage}</Text>
          </View>
        )}

        {/* ERROR MESSAGE */}

        {errorMessage !== "" && (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        {/* SAVE AND RESET BUTTONS */}

        <ActionButton
          label="Save Club Branding"
          onPress={handleSave}
          variant="primary"
          clubId={clubId}
          disabled={!canSave || !hasChanges}
        />

        <ActionButton
          label="Reset Colours to MatchVote Defaults"
          onPress={handleReset}
          variant="neutral"
          clubId={clubId}
        />

        <ActionButton
          label="Return to Dashboard"
          onPress={onBack}
          variant="neutral"
          clubId={clubId}
        />

        {/* DEVELOPMENT NOTICE */}

        <View style={styles.developmentCard}>
          <Text style={styles.developmentHeading}>Development notice</Text>

          <Text style={styles.developmentText}>
            Branding is currently stored in temporary application memory.
            Permanent storage and administrator permissions will be introduced
            when the database and authentication system are connected.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

// =====================================
// REUSABLE COLOUR SELECTOR
// =====================================

type ColourSelectorProps = {
  title: string;
  description: string;
  value: string;
  valid: boolean;
  previewColour: string;
  onChange: (value: string) => void;
  theme: ThemeColours;
};

function ColourSelector({
  title,
  description,
  value,
  valid,
  previewColour,
  onChange,
  theme,
}: ColourSelectorProps) {
  const styles = createStyles(theme);

  return (
    <View style={styles.card}>
      <Text style={styles.sectionHeading}>{title}</Text>

      <Text style={styles.description}>{description}</Text>

      {/* PRESET COLOUR OPTIONS */}

      <View style={styles.colourGrid}>
        {colourPresets.map((colour) => {
          const selected = value.toUpperCase() === colour;

          return (
            <Pressable
              key={colour}
              onPress={() => onChange(colour)}
              accessibilityRole="radio"
              accessibilityLabel={`${title}: ${colour}`}
              accessibilityState={{
                checked: selected,
              }}
              style={[
                styles.colourSwatch,
                { backgroundColor: colour },
                selected && styles.selectedSwatch,
              ]}
            >
              {selected && (
                <Text
                  style={[
                    styles.colourCheck,
                    { color: getContrastText(colour) },
                  ]}
                >
                  ✓
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* CUSTOM HEX COLOUR */}

      <Text style={styles.inputLabel}>Custom HEX colour</Text>

      <View style={styles.inputRow}>
        <View
          style={[styles.colourSample, { backgroundColor: previewColour }]}
        />

        <TextInput
          style={[styles.input, !valid && styles.invalidInput]}
          value={value}
          onChangeText={onChange}
          placeholder="#2563EB"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={7}
          accessibilityLabel={`${title} HEX code`}
        />
      </View>

      {!valid && (
        <Text style={styles.validationText}>
          Enter a valid HEX colour, for example #2563EB.
        </Text>
      )}
    </View>
  );
}

// =====================================
// DYNAMIC SCREEN STYLING
// =====================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },

    scrollContent: {
      flexGrow: 1,
    },

    container: {
      width: "100%",
      maxWidth: layout.screenMaxWidth,
      alignSelf: "center",
      padding: spacing.xl,
    },

    clubCard: {
      padding: spacing.xl,
      borderRadius: radius.xl,
      alignItems: "center",
      marginBottom: spacing.xl,
    },

    logoPreview: {
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.xl,
    },

    logoHelpText: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      textAlign: "center",
      marginTop: spacing.sm,
      lineHeight: 18,
    },

    clubName: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      textAlign: "center",
    },

    clubReference: {
      fontSize: fontSize.sm,
      marginTop: spacing.sm,
    },

    heading: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.sm,
    },

    sectionHeading: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.sm,
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 22,
      marginBottom: spacing.lg,
    },

    card: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: theme.border,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },

    colourGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.md,
      marginBottom: spacing.xl,
    },

    colourSwatch: {
      width: 40,
      height: 40,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: "center",
      justifyContent: "center",
    },

    selectedSwatch: {
      borderWidth: 3,
      borderColor: theme.text,
    },

    colourCheck: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
    },

    inputLabel: {
      fontSize: fontSize.sm,
      fontWeight: "600",
      color: theme.text,
      marginBottom: spacing.sm,
    },

    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
    },

    colourSample: {
      width: 48,
      height: 48,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: theme.border,
    },

    input: {
      flex: 1,
      minHeight: layout.buttonMinHeight,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      backgroundColor: theme.background,
      color: theme.text,
      fontSize: fontSize.md,
    },

    invalidInput: {
      borderColor: theme.danger,
    },

    validationText: {
      color: theme.danger,
      fontSize: fontSize.xs,
      marginTop: spacing.sm,
    },

    previewContainer: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      overflow: "hidden",
    },

    previewHeader: {
      padding: spacing.lg,
    },

    previewHeaderText: {
      fontSize: fontSize.md,
      fontWeight: "bold",
    },

    previewContent: {
      padding: spacing.md,
      backgroundColor: theme.background,
      gap: spacing.md,
    },

    previewClubCard: {
      padding: spacing.lg,
      borderRadius: radius.md,
    },

    previewClubName: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
    },

    previewTagline: {
      fontSize: fontSize.xs,
      marginTop: spacing.sm,
    },

    previewButton: {
      padding: spacing.md,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      minHeight: layout.buttonMinHeight,
    },

    previewButtonText: {
      fontSize: fontSize.sm,
      fontWeight: "600",
    },

    previewPlayer: {
      padding: spacing.md,
      borderRadius: radius.md,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    previewLabel: {
      color: theme.secondaryText,
      fontSize: fontSize.sm,
    },

    progressTrack: {
      height: 10,
      borderRadius: radius.full,
      backgroundColor: theme.surfaceSecondary,
      overflow: "hidden",
    },

    progressFill: {
      width: "75%",
      height: "100%",
      borderRadius: radius.full,
    },

    warningCard: {
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: theme.warningBackground,
      marginBottom: spacing.lg,
    },

    warningText: {
      color: theme.warning,
      fontSize: fontSize.sm,
      textAlign: "center",
    },

    successCard: {
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: theme.successBackground,
      marginBottom: spacing.lg,
    },

    successText: {
      color: theme.success,
      fontSize: fontSize.sm,
      fontWeight: "600",
      textAlign: "center",
    },

    errorCard: {
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: theme.dangerBackground,
      marginBottom: spacing.lg,
    },

    errorText: {
      color: theme.danger,
      fontSize: fontSize.sm,
      textAlign: "center",
    },

    developmentCard: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.md,
      padding: spacing.lg,
      marginTop: spacing.xl,
    },

    developmentHeading: {
      color: theme.text,
      fontSize: fontSize.sm,
      fontWeight: "bold",
      marginBottom: spacing.sm,
    },

    developmentText: {
      color: theme.secondaryText,
      fontSize: fontSize.xs,
      lineHeight: 20,
    },
  });
}
