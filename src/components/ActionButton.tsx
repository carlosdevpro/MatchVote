import { Pressable, StyleSheet, Text } from "react-native";

import {
  fontSize,
  getContrastText,
  layout,
  radius,
  spacing,
} from "../constants/appTheme";

import { useAppTheme } from "../hooks/useAppTheme";

// ==========================================
// AVAILABLE BUTTON VARIANTS
// ==========================================

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "neutral"
  | "danger"
  | "success";

// ==========================================
// BUTTON PROPERTIES
// ==========================================

interface ActionButtonProps {
  label: string;

  onPress: () => void;

  disabled?: boolean;

  variant?: ButtonVariant;

  clubId?: string | null;

  // Retained temporarily for compatibility
  // with our existing screens.

  colour?: string;
}

// ==========================================
// REUSABLE ACTION BUTTON
// ==========================================

export default function ActionButton({
  label,

  onPress,

  disabled = false,

  variant = "primary",

  clubId,

  colour,
}: ActionButtonProps) {
  // Retrieve the correct application theme.
  // Without a club ID, use MatchVote branding.

  const { theme } = useAppTheme(clubId);

  // ========================================
  // SELECT BUTTON COLOURS
  // ========================================

  let backgroundColour = theme.primary;

  let textColour = theme.onPrimary;

  switch (variant) {
    case "secondary":
      backgroundColour = theme.secondary;

      textColour = theme.onSecondary;

      break;

    case "neutral":
      backgroundColour = theme.surfaceSecondary;

      textColour = theme.text;

      break;

    case "danger":
      backgroundColour = theme.danger;

      textColour = getContrastText(backgroundColour);

      break;

    case "success":
      backgroundColour = theme.success;

      textColour = getContrastText(backgroundColour);

      break;

    case "primary":

    default:
      backgroundColour = theme.primary;

      textColour = theme.onPrimary;

      break;
  }

  // ========================================
  // LEGACY COLOUR SUPPORT
  // ========================================

  // Existing screens may still supply
  // a hardcoded colour.
  //
  // Keep these working until we migrate
  // all screens to our new theme system.

  if (colour) {
    backgroundColour = colour;

    textColour = getContrastText(colour);
  }

  // ========================================
  // DISABLED BUTTON APPEARANCE
  // ========================================

  if (disabled) {
    backgroundColour = theme.disabled;

    textColour = theme.disabledText;
  }

  // ========================================
  // RENDER BUTTON
  // ========================================

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled,
      }}
      style={({ pressed }) => [
        styles.button,

        {
          backgroundColor: backgroundColour,
        },

        pressed && !disabled && styles.pressedButton,
      ]}
    >
      <Text
        style={[
          styles.buttonText,

          {
            color: textColour,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// ==========================================
// GLOBAL BUTTON STYLING
// ==========================================

const styles = StyleSheet.create({
  button: {
    minHeight: layout.buttonMinHeight,

    paddingVertical: spacing.lg,

    paddingHorizontal: spacing.xl,

    borderRadius: radius.md,

    alignItems: "center",

    justifyContent: "center",

    marginTop: spacing.md,
  },

  buttonText: {
    fontSize: fontSize.md,

    fontWeight: "bold",

    textAlign: "center",
  },

  pressedButton: {
    opacity: 0.8,
  },
});
