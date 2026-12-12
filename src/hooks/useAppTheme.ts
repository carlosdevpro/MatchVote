import { useThemeContext } from "../context/ThemeContext";

// ==========================================
// MATCHVOTE APPLICATION THEME HOOK
// ==========================================

// If a club ID is supplied, return that
// club's personalised theme.

// If no club ID is supplied, return
// MatchVote's neutral platform theme.

export function useAppTheme(clubId?: string | null) {
  const {
    mode,
    platformTheme,
    setMode,
    toggleMode,
    getClubTheme,
    getClubBranding,
    updateClubBranding,
    resetClubBranding,

    // Club logo management.
    updateClubLogo,
    removeClubLogo,
  } = useThemeContext();

  // Select the appropriate theme.

  const theme = clubId ? getClubTheme(clubId) : platformTheme;

  // Return the theme and its controls.

  return {
    theme,

    mode,

    isDark: mode === "dark",

    setMode,

    toggleMode,

    getClubBranding,

    updateClubBranding,

    resetClubBranding,

    // Allow screens to upload, replace
    // and remove club logos.

    updateClubLogo,

    removeClubLogo,
  };
}
