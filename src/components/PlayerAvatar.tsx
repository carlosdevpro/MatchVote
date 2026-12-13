// ==========================================
// MATCHVOTE PLAYER AVATAR
// ==========================================

// Reusable player photograph and initials
// component for use throughout MatchVote.

import { useState } from "react";

import {
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { useAppTheme } from "../hooks/useAppTheme";

import type { Player } from "../types";

// ==========================================
// COMPONENT PROPERTIES
// ==========================================

interface PlayerAvatarProps {
  player: Pick<Player, "firstName" | "lastName" | "photoUri">;

  clubId?: string | null;

  size?: number;

  style?: StyleProp<ViewStyle>;
}

// ==========================================
// PLAYER AVATAR COMPONENT
// ==========================================

export default function PlayerAvatar({
  player,
  clubId,
  size = 64,
  style,
}: PlayerAvatarProps) {
  // Retrieve the appropriate club theme.
  const { theme } = useAppTheme(clubId ?? undefined);

  // Track photographs that fail to load.
  const [failedPhotoUri, setFailedPhotoUri] = useState<string | null>(null);

  // Retrieve the player's full name.
  const fullName = `${player.firstName} ${player.lastName}`.trim();

  // Generate initials from the player's name.
  const initials =
    (
      player.firstName.trim().charAt(0) + player.lastName.trim().charAt(0)
    ).toUpperCase() || "?";

  // Retrieve the player's photograph.
  const photoUri = player.photoUri?.trim() || null;

  // Only display a valid photograph that
  // has not previously failed to load.
  const showPhoto = photoUri !== null && photoUri !== failedPhotoUri;

  // ========================================
  // RENDER PLAYER AVATAR
  // ========================================

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Profile avatar for ${fullName}`}
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.primary,
          borderColor: theme.border,
        },
        style,
      ]}
    >
      {showPhoto ? (
        <Image
          source={{ uri: photoUri }}
          style={styles.photograph}
          resizeMode="cover"
          onError={() => setFailedPhotoUri(photoUri)}
        />
      ) : (
        <Text
          style={[
            styles.initials,
            {
              color: theme.onPrimary,
              fontSize: size * 0.34,
            },
          ]}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}

// ==========================================
// COMPONENT STYLES
// ==========================================

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    flexShrink: 0,
  },

  photograph: {
    width: "100%",
    height: "100%",
  },

  initials: {
    fontWeight: "700",
    textAlign: "center",
  },
});
