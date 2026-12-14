import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";

import { ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import PlayerAvatar from "../components/PlayerAvatar";

import { useClubs } from "../context/ClubContext";
import { usePlayers } from "../context/PlayerContext";
import { useAppTheme } from "../hooks/useAppTheme";

import { getPlayerFullName } from "../lib/players";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

import type { TeamPlayer } from "../types";

// ==========================================
// MATCHVOTE PLAYER PHOTOGRAPH SCREEN
// ==========================================

export default function PlayerPhotoScreen() {
  const router = useRouter();

  const { playerId } = useLocalSearchParams<{ playerId: string }>();

  const { activeTeam } = useClubs();

  const { getPlayerById, updatePlayerPhoto, removePlayerPhoto } = usePlayers();

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  // Locate the player using their permanent ID.

  const player = typeof playerId === "string" ? getPlayerById(playerId) : null;

  // Prevent access to players outside the
  // currently selected team.

  if (!player || !activeTeam || player.teamId !== activeTeam.id) {
    return (
      <View style={styles.screen}>
        <View style={styles.container}>
          <Text style={styles.heading}>Player unavailable</Text>

          <Text style={styles.description}>
            Please select a valid player from your squad.
          </Text>

          <ActionButton
            label="Return to Squad"
            onPress={() => router.dismissTo("/manage-players")}
            clubId={clubId}
          />
        </View>
      </View>
    );
  }

  // Prevent photograph changes to archived players.

  if (player.status !== "active") {
    return (
      <View style={styles.screen}>
        <View style={styles.container}>
          <Text style={styles.heading}>Player archived</Text>

          <Text style={styles.description}>
            Restore this player before changing their profile photograph.
          </Text>

          <ActionButton
            label="Return to Player Profile"
            onPress={() => router.back()}
            clubId={clubId}
          />
        </View>
      </View>
    );
  }

  return (
    <PlayerPhotoForm
      key={player.id}
      player={player}
      teamName={activeTeam.name}
      ageGroup={activeTeam.ageGroup}
      clubId={clubId}
      theme={theme}
      onSave={(photoUri) => {
        if (photoUri === null) {
          removePlayerPhoto(player.id);
        } else {
          updatePlayerPhoto(player.id, photoUri);
        }
      }}
      onBack={() => router.back()}
    />
  );
}

// ==========================================
// FORM PROPERTIES
// ==========================================

interface PlayerPhotoFormProps {
  player: TeamPlayer;
  teamName: string;
  ageGroup: string;
  clubId?: string;
  theme: ThemeColours;
  onSave: (photoUri: string | null) => void;
  onBack: () => void;
}

// ==========================================
// PLAYER PHOTOGRAPH FORM
// ==========================================

function PlayerPhotoForm({
  player,
  teamName,
  ageGroup,
  clubId,
  theme,
  onSave,
  onBack,
}: PlayerPhotoFormProps) {
  const styles = createStyles(theme);

  // Store draft and saved photographs separately.

  const [photoUri, setPhotoUri] = useState<string | null>(player.photoUri);

  const [savedPhotoUri, setSavedPhotoUri] = useState<string | null>(
    player.photoUri,
  );

  const [isPickingPhoto, setIsPickingPhoto] = useState(false);

  const [successMessage, setSuccessMessage] = useState("");

  const [errorMessage, setErrorMessage] = useState("");

  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Determine whether the photograph has changed.

  const hasChanges = photoUri !== savedPhotoUri;

  // Create a temporary player object for the preview.
  // The original player remains unchanged.

  const previewPlayer = {
    ...player,
    photoUri,
  };

  // ========================================
  // SELECT PLAYER PHOTOGRAPH
  // ========================================

  async function handlePickPhoto() {
    if (isPickingPhoto) return;

    setIsPickingPhoto(true);
    setErrorMessage("");
    setSuccessMessage("");
    setConfirmDiscard(false);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        allowsMultipleSelection: false,
        quality: 1,
      });

      // Preserve the existing photograph
      // if image selection is cancelled.

      if (result.canceled) {
        return;
      }

      const asset = result.assets[0];

      if (!asset || !asset.uri) {
        throw new Error("No valid photograph was selected.");
      }

      // Supported image formats.

      const allowedTypes = ["image/png", "image/jpeg", "image/webp"];

      const mimeType = asset.mimeType || asset.file?.type;

      const fileName = asset.fileName || asset.file?.name || "";

      const validExtension = /\.(png|jpe?g|webp)$/i.test(fileName);

      if (
        mimeType
          ? !allowedTypes.includes(mimeType.toLowerCase())
          : !validExtension
      ) {
        throw new Error("Please select a PNG, JPEG or WebP image.");
      }

      // Maximum permitted file size: 5 MB.

      const maxFileSize = 5 * 1024 * 1024;

      const fileSize = asset.fileSize ?? asset.file?.size;

      if (fileSize === undefined) {
        throw new Error(
          "Unable to verify the photograph size. " +
            "Please select another image.",
        );
      }

      if (fileSize > maxFileSize) {
        throw new Error("Your photograph must not exceed 5 MB.");
      }

      // Update the preview only.
      // Nothing is saved at this stage.

      setPhotoUri(asset.uri);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to select a photograph.",
      );
    } finally {
      setIsPickingPhoto(false);
    }
  }

  // ========================================
  // REMOVE DRAFT PHOTOGRAPH
  // ========================================

  function handleRemovePhoto() {
    setPhotoUri(null);
    setSuccessMessage("");
    setErrorMessage("");
    setConfirmDiscard(false);
  }

  // ========================================
  // SAVE PHOTOGRAPH
  // ========================================

  function handleSave() {
    if (!hasChanges || isPickingPhoto) {
      return;
    }

    try {
      onSave(photoUri);

      setSavedPhotoUri(photoUri);

      setSuccessMessage(
        photoUri === null
          ? "Player photograph removed successfully."
          : "Player photograph saved successfully.",
      );

      setErrorMessage("");
      setConfirmDiscard(false);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to save the player photograph.",
      );
    }
  }

  // ========================================
  // RESET UNSAVED CHANGES
  // ========================================

  function handleReset() {
    setPhotoUri(savedPhotoUri);
    setSuccessMessage("");
    setErrorMessage("");
    setConfirmDiscard(false);
  }

  // ========================================
  // RETURN TO PLAYER PROFILE
  // ========================================

  function handleBack() {
    if (isPickingPhoto) {
      return;
    }

    if (hasChanges) {
      setConfirmDiscard(true);
      return;
    }

    onBack();
  }

  // ========================================
  // SCREEN CONTENT
  // ========================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.container}>
        {/* PLAYER IDENTITY */}

        <View style={styles.identityCard}>
          <PlayerAvatar player={previewPlayer} clubId={clubId} size={110} />

          <Text style={styles.playerName}>{getPlayerFullName(player)}</Text>

          <Text style={styles.identityText}>
            {teamName} · {ageGroup}
          </Text>

          <Text selectable style={styles.playerReference}>
            {player.registrationNumber}
          </Text>
        </View>

        <Text style={styles.heading}>Player Photograph</Text>

        <Text style={styles.description}>
          Manage this player's profile photograph.
        </Text>

        {/* PHOTOGRAPH MANAGEMENT */}

        <View style={styles.card}>
          <Text style={styles.sectionHeading}>Profile Photograph</Text>

          <Text style={styles.description}>
            Select a photograph to personalise this player's profile.
          </Text>

          <View style={styles.photoPreview}>
            <PlayerAvatar player={previewPlayer} clubId={clubId} size={150} />
          </View>

          <View style={styles.buttonGroup}>
            <ActionButton
              label={
                isPickingPhoto
                  ? "Selecting photograph..."
                  : photoUri
                    ? "Change Photograph"
                    : "Select Photograph"
              }
              onPress={handlePickPhoto}
              clubId={clubId}
              disabled={isPickingPhoto}
            />

            <ActionButton
              label="Remove Photograph"
              onPress={handleRemovePhoto}
              variant="danger"
              clubId={clubId}
              disabled={photoUri === null || isPickingPhoto}
            />
          </View>

          <Text style={styles.helpText}>JPEG, PNG or WebP. Maximum 5 MB.</Text>

          <Text style={styles.helpText}>
            Photograph changes are only applied when you press Save Changes.
          </Text>
        </View>

        {/* PHOTOGRAPH PRIVACY */}

        <View style={styles.card}>
          <Text style={styles.sectionHeading}>Photograph Privacy</Text>

          <Text style={styles.description}>
            Profile photographs are optional for all players.
          </Text>

          <Text style={styles.description}>
            Ensure you have the appropriate permission before adding a
            photograph, including any required parent or guardian permission for
            younger players.
          </Text>
        </View>

        {/* UNSAVED CHANGES */}

        {hasChanges && (
          <View style={styles.warningCard}>
            <Text style={styles.warningText}>
              You have unsaved photograph changes.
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

        <View style={styles.buttonGroup}>
          <ActionButton
            label="Save Changes"
            onPress={handleSave}
            clubId={clubId}
            disabled={!hasChanges || isPickingPhoto}
          />

          <ActionButton
            label="Reset Changes"
            onPress={handleReset}
            variant="neutral"
            clubId={clubId}
            disabled={!hasChanges || isPickingPhoto}
          />

          <ActionButton
            label="Return to Player Profile"
            onPress={handleBack}
            variant="neutral"
            clubId={clubId}
            disabled={isPickingPhoto}
          />
        </View>

        {/* DISCARD CONFIRMATION */}

        {confirmDiscard && (
          <View style={styles.warningCard}>
            <Text style={styles.sectionHeading}>Discard unsaved changes?</Text>

            <Text style={styles.description}>
              Your photograph changes will be lost if you leave without saving.
            </Text>

            <View style={styles.buttonGroup}>
              <ActionButton
                label="Continue Editing"
                onPress={() => setConfirmDiscard(false)}
                variant="neutral"
                clubId={clubId}
              />

              <ActionButton
                label="Discard Changes"
                onPress={onBack}
                variant="danger"
                clubId={clubId}
              />
            </View>
          </View>
        )}

        {/* DEVELOPMENT NOTICE */}

        <View style={styles.developmentCard}>
          <Text style={styles.sectionHeading}>Development Notice</Text>

          <Text style={styles.developmentText}>
            Photographs are currently stored temporarily during this application
            session.
          </Text>

          <Text style={styles.developmentText}>
            Secure image storage and authenticated access permissions will be
            introduced when the backend is connected. Use fictional or
            non-identifying images during development testing.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

// ==========================================
// DYNAMIC SCREEN STYLING
// ==========================================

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

    identityCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: radius.xl,
      padding: spacing.xl,
      alignItems: "center",
      marginBottom: spacing.xl,
      gap: spacing.sm,
    },

    playerName: {
      fontSize: fontSize.xxl,
      fontWeight: "700",
      color: theme.text,
      textAlign: "center",
      marginTop: spacing.sm,
    },

    identityText: {
      color: theme.secondaryText,
      fontSize: fontSize.sm,
      textAlign: "center",
    },

    playerReference: {
      color: theme.secondaryText,
      fontSize: fontSize.xs,
      textAlign: "center",
    },

    heading: {
      color: theme.text,
      fontSize: fontSize.xxl,
      fontWeight: "700",
      marginBottom: spacing.sm,
    },

    sectionHeading: {
      color: theme.text,
      fontSize: fontSize.lg,
      fontWeight: "700",
      marginBottom: spacing.sm,
    },

    description: {
      color: theme.secondaryText,
      fontSize: fontSize.sm,
      lineHeight: 22,
      marginBottom: spacing.md,
    },

    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },

    photoPreview: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: spacing.xl,
    },

    buttonGroup: {
      gap: spacing.md,
    },

    helpText: {
      color: theme.secondaryText,
      fontSize: fontSize.xs,
      textAlign: "center",
      lineHeight: 18,
      marginTop: spacing.md,
    },

    warningCard: {
      backgroundColor: theme.warningBackground,
      borderRadius: radius.md,
      padding: spacing.lg,
      marginVertical: spacing.md,
    },

    warningText: {
      color: theme.warning,
      fontSize: fontSize.sm,
      textAlign: "center",
    },

    successCard: {
      backgroundColor: theme.successBackground,
      borderRadius: radius.md,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },

    successText: {
      color: theme.success,
      fontSize: fontSize.sm,
      fontWeight: "600",
      textAlign: "center",
    },

    errorCard: {
      backgroundColor: theme.dangerBackground,
      borderRadius: radius.md,
      padding: spacing.lg,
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

    developmentText: {
      color: theme.secondaryText,
      fontSize: fontSize.xs,
      lineHeight: 20,
      marginBottom: spacing.sm,
    },
  });
}
