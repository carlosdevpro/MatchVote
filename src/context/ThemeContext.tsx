import { createContext, useContext, useState, type ReactNode } from "react";

import {
  createAppTheme,
  defaultBranding,
  isValidHexColour,
  type ClubBranding,
  type ThemeColours,
  type ThemeMode,
} from "../constants/appTheme";

// ==========================================
// CLUB BRANDING STORAGE
// ==========================================

// Each club has its own branding,
// identified by its unique club ID.

type ClubBrandingMap = Record<string, ClubBranding>;

// ==========================================
// THEME CONTEXT STRUCTURE
// ==========================================

interface ThemeContextType {
  mode: ThemeMode;

  platformTheme: ThemeColours;

  setMode: (mode: ThemeMode) => void;

  toggleMode: () => void;

  getClubBranding: (clubId: string) => ClubBranding;

  getClubTheme: (clubId: string) => ThemeColours;

  // Allow individual branding properties to be updated.

  updateClubBranding: (clubId: string, branding: Partial<ClubBranding>) => void;

  resetClubBranding: (clubId: string) => void;

  // Club logo management.

  updateClubLogo: (clubId: string, logoUri: string) => void;

  removeClubLogo: (clubId: string) => void;
}

// ==========================================
// PROVIDER PROPERTIES
// ==========================================

interface ThemeProviderProps {
  children: ReactNode;
}

// ==========================================
// CREATE THE CONTEXT
// ==========================================

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// ==========================================
// THEME PROVIDER
// ==========================================

export function AppThemeProvider({ children }: ThemeProviderProps) {
  // The individual user's appearance.
  // Light mode is our initial default.

  const [mode, setMode] = useState<ThemeMode>("light");

  // Store branding separately for each club.

  const [clubBranding, setClubBranding] = useState<ClubBrandingMap>({});

  // MatchVote's own neutral platform theme.

  const platformTheme = createAppTheme(mode, defaultBranding);

  // ========================================
  // SWITCH LIGHT AND DARK MODE
  // ========================================

  function toggleMode() {
    setMode((previousMode) => (previousMode === "light" ? "dark" : "light"));
  }

  // ========================================
  // GET A CLUB'S BRANDING
  // ========================================

  function getClubBranding(clubId: string): ClubBranding {
    return clubBranding[clubId] ?? defaultBranding;
  }

  // ========================================
  // GET A CLUB'S COMPLETE THEME
  // ========================================

  function getClubTheme(clubId: string): ThemeColours {
    return createAppTheme(mode, getClubBranding(clubId));
  }

  // ========================================
  // UPDATE CLUB BRANDING
  // ========================================

  function updateClubBranding(clubId: string, branding: Partial<ClubBranding>) {
    // A valid club ID must be supplied.

    if (!clubId.trim()) {
      throw new Error("A club ID is required.");
    }

    // Validate the primary colour if supplied.

    if (
      branding.primaryColour !== undefined &&
      !isValidHexColour(branding.primaryColour)
    ) {
      throw new Error("Please provide a valid primary HEX colour.");
    }

    // Validate the secondary colour if supplied.

    if (
      branding.secondaryColour !== undefined &&
      !isValidHexColour(branding.secondaryColour)
    ) {
      throw new Error("Please provide a valid secondary HEX colour.");
    }

    // Validate the logo URI if supplied.
    // Null is allowed when removing a logo.

    if (
      branding.logoUri !== undefined &&
      branding.logoUri !== null &&
      !branding.logoUri.trim()
    ) {
      throw new Error("Please provide a valid logo location.");
    }

    // Update only the supplied branding properties.
    // Preserve all other existing properties.

    setClubBranding((previousBranding) => {
      const existingBranding = previousBranding[clubId] ?? defaultBranding;

      return {
        ...previousBranding,

        [clubId]: {
          ...existingBranding,

          primaryColour:
            branding.primaryColour !== undefined
              ? branding.primaryColour.toUpperCase()
              : existingBranding.primaryColour,

          secondaryColour:
            branding.secondaryColour !== undefined
              ? branding.secondaryColour.toUpperCase()
              : existingBranding.secondaryColour,

          logoUri:
            branding.logoUri !== undefined
              ? branding.logoUri
              : (existingBranding.logoUri ?? null),
        },
      };
    });
  }

  // ========================================
  // UPDATE CLUB LOGO
  // ========================================

  function updateClubLogo(clubId: string, logoUri: string) {
    // Ensure a logo location has been supplied.

    if (!logoUri.trim()) {
      throw new Error("Please select a valid club logo.");
    }

    // Update the logo without changing club colours.

    updateClubBranding(clubId, {
      logoUri,
    });
  }

  // ========================================
  // REMOVE CLUB LOGO
  // ========================================

  function removeClubLogo(clubId: string) {
    // Remove only the logo.
    // Preserve both club colours.

    updateClubBranding(clubId, {
      logoUri: null,
    });
  }

  // ========================================
  // RESTORE DEFAULT CLUB COLOURS
  // ========================================

  function resetClubBranding(clubId: string) {
    // Restore MatchVote's default colours.
    // Preserve the existing club logo.

    updateClubBranding(clubId, {
      primaryColour: defaultBranding.primaryColour,
      secondaryColour: defaultBranding.secondaryColour,
    });
  }

  // ========================================
  // PROVIDE THEME DATA TO THE APPLICATION
  // ========================================

  return (
    <ThemeContext.Provider
      value={{
        mode,

        platformTheme,

        setMode,

        toggleMode,

        getClubBranding,

        getClubTheme,

        updateClubBranding,

        resetClubBranding,

        updateClubLogo,

        removeClubLogo,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// ==========================================
// ACCESS THE THEME CONTEXT
// ==========================================

export function useThemeContext() {
  const context = useContext(ThemeContext);

  if (context === undefined) {
    throw new Error("useThemeContext must be used within an AppThemeProvider.");
  }

  return context;
}
