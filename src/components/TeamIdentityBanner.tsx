import { View, StyleSheet, useWindowDimensions } from "react-native";
import { useAppTheme } from "../hooks/useAppTheme";

type Props = {
  primaryColour: string;
  secondaryColour: string;
};

export default function TeamIdentityBanner({
  primaryColour,
  secondaryColour,
}: Props) {
  const { theme } = useAppTheme();
  const { width } = useWindowDimensions();

  const bannerWidth = Math.min(width - 86, 514);

  return (
    <View
      accessibilityLabel={`Team colours: ${primaryColour} and ${secondaryColour}`}
      style={[
        styles.banner,
        {
          backgroundColor: primaryColour,
          borderColor: theme.border,
        },
      ]}
    >
      <View
        style={[
          styles.diagonal,
          {
            width: Math.max(bannerWidth * 0.65, 150),
            backgroundColor: "#929292",
          },
        ]}
      />

      <View
        style={[
          styles.diagonal,
          {
            width: Math.max(bannerWidth * 0.65, 150),
            right: -72,
            backgroundColor: secondaryColour,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    height: 100,
    width: "100%",
    borderWidth: 1,
    borderRadius: 10,
    overflow: "hidden",
    position: "relative",
  },
  diagonal: {
    position: "absolute",
    height: 240,
    top: -70,
    right: -60,
    transform: [{ rotate: "42deg" }],
  },
});
