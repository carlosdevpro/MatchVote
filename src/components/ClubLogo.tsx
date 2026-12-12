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

import { radius } from "../constants/appTheme";

// ==========================================
// CLUB LOGO COMPONENT PROPERTIES
// ==========================================

interface ClubLogoProps {
  // Unique club identifier.
  clubId?: string | null;

  // Club name for accessibility.
  clubName?: string;

  // Width and height of the logo.
  size?: number;

  // Optional image for unsaved logo previews.
  logoUri?: string | null;

  // Optional additional styling.
  style?: StyleProp<ViewStyle>;
}

// ==========================================
// REUSABLE CLUB LOGO COMPONENT
// ==========================================

export default function ClubLogo({
  clubId,
  clubName = "Club",
  size = 80,
  logoUri,
  style,
}: ClubLogoProps) {
  // Retrieve the club's theme and branding.

  const { theme, getClubBranding } = useAppTheme(clubId);

  // Track any image that fails to load.

  const [failedUri, setFailedUri] = useState<string | null>(null);

  // Retrieve the club's saved logo.

  const savedLogoUri = clubId
    ? (getClubBranding(clubId).logoUri ?? null)
    : null;

  // Use a supplied preview image when available.
  // Explicit null allows a removal preview.
  // Otherwise, use the club's saved logo.

  const currentLogoUri = logoUri !== undefined ? logoUri : savedLogoUri;

  // Determine whether an image can be displayed.

  const hasLogo = Boolean(currentLogoUri && currentLogoUri !== failedUri);

  // ========================================
  // RENDER CLUB LOGO
  // ========================================

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${clubName} logo`}
      style={[
        styles.container,
        {
          width: size,

          height: size,

          backgroundColor: theme.surface,

          borderColor: theme.border,
        },
        style,
      ]}
    >
      {hasLogo && currentLogoUri ? (
        <Image
          key={currentLogoUri}
          source={{ uri: currentLogoUri }}
          style={{
            width: size * 0.85,

            height: size * 0.85,
          }}
          resizeMode="contain"
          accessible={false}
          onError={() => {
            setFailedUri(currentLogoUri);
          }}
          onLoad={() => {
            setFailedUri(null);
          }}
        />
      ) : (
        // Default shield when no logo exists
        // or the uploaded image fails to load.

        <Text
          style={{
            fontSize: size * 0.48,

            color: theme.text,
          }}
        >
          🛡️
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

    borderRadius: radius.full,

    borderWidth: 1,

    overflow: "hidden",
  },
});
