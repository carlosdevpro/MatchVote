// ==========================================
// MATCHVOTE GLOBAL DESIGN SYSTEM
// ==========================================

// Available application appearance modes.
export type ThemeMode = "light" | "dark";

// ==========================================
// THEME COLOUR STRUCTURE
// ==========================================

// Every theme must provide these colours.
export interface ThemeColours {
  background: string;
  surface: string;
  surfaceSecondary: string;

  primary: string;
  secondary: string;

  onPrimary: string;
  onSecondary: string;

  text: string;
  secondaryText: string;
  placeholder: string;

  border: string;

  success: string;
  warning: string;
  danger: string;

  successBackground: string;
  warningBackground: string;
  dangerBackground: string;

  disabled: string;
  disabledText: string;
}

// ==========================================
// CLUB BRANDING
// ==========================================

// Branding that club administrators can customise.
export interface ClubBranding {
  primaryColour: string;
  secondaryColour: string;

  // Optional club logo.
  // Null means the club has no uploaded logo.
  logoUri?: string | null;
}

// Default MatchVote branding.
export const defaultBranding: ClubBranding = {
  primaryColour: "#2563EB",
  secondaryColour: "#0F172A",
  logoUri: null,
};

// ==========================================
// LIGHT THEME
// ==========================================

export const lightTheme: ThemeColours = {
  background: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceSecondary: "#E2E8F0",

  primary: "#2563EB",
  secondary: "#0F172A",

  onPrimary: "#FFFFFF",
  onSecondary: "#FFFFFF",

  text: "#0F172A",
  secondaryText: "#475569",
  placeholder: "#64748B",

  border: "#CBD5E1",

  success: "#15803D",
  warning: "#B45309",
  danger: "#B91C1C",

  successBackground: "#DCFCE7",
  warningBackground: "#FEF3C7",
  dangerBackground: "#FEE2E2",

  disabled: "#E2E8F0",
  disabledText: "#64748B",
};

// ==========================================
// DARK THEME
// ==========================================

export const darkTheme: ThemeColours = {
  background: "#0F172A",
  surface: "#1E293B",
  surfaceSecondary: "#334155",

  primary: "#2563EB",
  secondary: "#0F172A",

  onPrimary: "#FFFFFF",
  onSecondary: "#FFFFFF",

  text: "#F8FAFC",
  secondaryText: "#CBD5E1",
  placeholder: "#94A3B8",

  border: "#475569",

  success: "#4ADE80",
  warning: "#FBBF24",
  danger: "#F87171",

  successBackground: "#14532D",
  warningBackground: "#78350F",
  dangerBackground: "#7F1D1D",

  disabled: "#334155",
  disabledText: "#94A3B8",
};

// ==========================================
// GLOBAL SPACING
// ==========================================

// Consistent spacing throughout the application.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

// ==========================================
// BORDER RADIUS
// ==========================================

// Consistent rounded corners.
export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  full: 999,
};

// ==========================================
// TYPOGRAPHY
// ==========================================

// Consistent font sizes.
export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 30,
  display: 42,
};

// ==========================================
// GLOBAL LAYOUT
// ==========================================

export const layout = {
  screenMaxWidth: 500,
  dashboardMaxWidth: 900,
  buttonMinHeight: 48,
};

// ==========================================
// CLUB COLOUR PRESETS
// ==========================================

// Suggested colours for club administrators.
export const clubColourPresets = [
  { name: "Blue", value: "#2563EB" },
  { name: "Navy", value: "#1E3A8A" },
  { name: "Sky Blue", value: "#0284C7" },
  { name: "Red", value: "#B91C1C" },
  { name: "Claret", value: "#881337" },
  { name: "Green", value: "#166534" },
  { name: "Purple", value: "#7E22CE" },
  { name: "Orange", value: "#EA580C" },
  { name: "Yellow", value: "#FACC15" },
  { name: "Black", value: "#171717" },
  { name: "Grey", value: "#64748B" },
  { name: "White", value: "#FFFFFF" },
];

// ==========================================
// HEX COLOUR VALIDATION
// ==========================================

// Ensure a colour is a valid six-digit HEX value.
export function isValidHexColour(colour: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(colour);
}

// ==========================================
// ACCESSIBLE TEXT COLOUR
// ==========================================

// Calculate relative luminance for a colour.
function getLuminance(colour: string): number {
  const channels = [
    parseInt(colour.slice(1, 3), 16),
    parseInt(colour.slice(3, 5), 16),
    parseInt(colour.slice(5, 7), 16),
  ].map((channel) => {
    const value = channel / 255;

    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });

  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

// Automatically select black or white text,
// depending on which provides better contrast.
export function getContrastText(background: string): string {
  if (!isValidHexColour(background)) {
    return "#FFFFFF";
  }

  const luminance = getLuminance(background);

  const whiteContrast = 1.05 / (luminance + 0.05);

  const blackContrast = (luminance + 0.05) / 0.05;

  return whiteContrast >= blackContrast ? "#FFFFFF" : "#000000";
}

// ==========================================
// BUILD APPLICATION THEME
// ==========================================

// Combine the user's appearance preference
// with optional club branding.
export function createAppTheme(
  mode: ThemeMode,

  branding: ClubBranding = defaultBranding,
): ThemeColours {
  // Select the base appearance.
  const baseTheme = mode === "dark" ? darkTheme : lightTheme;

  // Validate the primary club colour.
  const primary = isValidHexColour(branding.primaryColour)
    ? branding.primaryColour
    : defaultBranding.primaryColour;

  // Validate the secondary club colour.
  const secondary = isValidHexColour(branding.secondaryColour)
    ? branding.secondaryColour
    : defaultBranding.secondaryColour;

  // Combine the base theme and club branding.
  return {
    ...baseTheme,

    primary,
    secondary,

    onPrimary: getContrastText(primary),
    onSecondary: getContrastText(secondary),
  };
}
