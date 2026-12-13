import { createContext, useContext, useState, type ReactNode } from "react";

import { getLocales } from "expo-localization";

import { enGB, type Translations } from "../constants/translations/en-GB";

import { enUS } from "../constants/translations/en-US";

// ==========================================
// SUPPORTED LOCALES
// ==========================================

export type AppLocale = "en-GB" | "en-US";

export type LocalePreference = "system" | AppLocale;

// ==========================================
// AVAILABLE TRANSLATIONS
// ==========================================

const translations: Record<AppLocale, Translations> = {
  "en-GB": enGB,
  "en-US": enUS,
};

// ==========================================
// AUTOMATIC REGIONAL DETECTION
// ==========================================

function detectDeviceLocale(): AppLocale {
  const deviceLocale = getLocales()[0];

  // Use American English for US regional settings.

  if (deviceLocale?.regionCode === "US") {
    return "en-US";
  }

  // British English is our default fallback.

  return "en-GB";
}

// ==========================================
// LOCALE CONTEXT TYPES
// ==========================================

interface LocaleContextType {
  locale: AppLocale;

  preference: LocalePreference;

  isAmericanEnglish: boolean;

  isBritishEnglish: boolean;

  t: Translations;

  setLocalePreference: (preference: LocalePreference) => void;
}

interface LocaleProviderProps {
  children: ReactNode;
}

// ==========================================
// CREATE CONTEXT
// ==========================================

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

// ==========================================
// LOCALE PROVIDER
// ==========================================

export function LocaleProvider({ children }: LocaleProviderProps) {
  // Automatically detect regional preferences.

  const [deviceLocale] = useState<AppLocale>(detectDeviceLocale);

  // Default to automatic regional detection.

  const [preference, setPreference] = useState<LocalePreference>("system");

  // Determine which locale should be displayed.

  const locale = preference === "system" ? deviceLocale : preference;

  // Retrieve the correct translations.

  const t = translations[locale];

  // ========================================
  // UPDATE REGIONAL PREFERENCE
  // ========================================

  function setLocalePreference(newPreference: LocalePreference) {
    setPreference(newPreference);
  }

  // ========================================
  // PROVIDE LOCALE TO THE APPLICATION
  // ========================================

  return (
    <LocaleContext.Provider
      value={{
        locale,
        preference,
        isAmericanEnglish: locale === "en-US",
        isBritishEnglish: locale === "en-GB",
        t,
        setLocalePreference,
      }}
    >
      {children}
    </LocaleContext.Provider>
  );
}

// ==========================================
// ACCESS LOCALE CONTEXT
// ==========================================

export function useLocaleContext() {
  const context = useContext(LocaleContext);

  if (context === undefined) {
    throw new Error("useLocaleContext must be used within a LocaleProvider.");
  }

  return context;
}
