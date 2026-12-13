import { useLocaleContext } from "../context/LocaleContext";

// ==========================================
// APPLICATION LOCALISATION HOOK
// ==========================================

// Provides access to regional preferences,
// translations and language selection.
//
// Can be used throughout MatchVote.

export function useLocale() {
  return useLocaleContext();
}
