import { Pressable, StyleSheet, Text } from "react-native";

// =====================================
// MATCHVOTE - REUSABLE ACTION BUTTON
// =====================================

// Defines the information that can
// be passed into our button component.

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  colour?: string;
};

// =====================================
// BUTTON COMPONENT
// =====================================

export default function ActionButton({
  label,
  onPress,
  disabled = false,
  colour = "#166534",
}: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={[
        styles.actionButton,
        { backgroundColor: colour },
        disabled && styles.disabledButton,
      ]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

// =====================================
// COMPONENT STYLING
// =====================================

const styles = StyleSheet.create({
  actionButton: {
    padding: 17,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 12,
  },

  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
  },

  disabledButton: {
    backgroundColor: "#35463c",
    opacity: 0.5,
  },
});
