import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";

import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { useFixtures } from "../context/FixtureContext";
import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

import type {
  CreateFixtureInput,
  FixtureLocation,
  FixtureType,
  Venue,
} from "../types";

// ==========================================
// FIXTURE OPTIONS
// ==========================================

const fixtureTypes: {
  value: FixtureType;
  label: string;
}[] = [
  { value: "league", label: "League" },
  { value: "cup", label: "Cup" },
  { value: "friendly", label: "Friendly" },
  { value: "tournament", label: "Tournament" },
  { value: "other", label: "Other" },
];

const fixtureLocations: {
  value: FixtureLocation;
  label: string;
}[] = [
  { value: "home", label: "Home" },
  { value: "away", label: "Away" },
  { value: "neutral", label: "Neutral" },
];

// ==========================================
// FIXTURE FORM
// ==========================================

function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 6);
  return digits.match(/.{1,2}/g)?.join("/") ?? "";
}

function formatTimeInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.match(/.{1,2}/g)?.join(":") ?? "";
}

function displayMatchDate(value: string): string {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year.slice(-2)}`;
}

function parseMatchDate(value: string): string {
  if (!/^\d{2}\/\d{2}\/\d{2}$/.test(value)) {
    throw new Error("Enter the match date as DD/MM/YY.");
  }

  const [day, month, year] = value.split("/");
  const result = `20${year}-${month}-${day}`;
  const parsed = new Date(`${result}T00:00:00Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== result
  ) {
    throw new Error("Enter a valid match date.");
  }

  return result;
}

function formatFixtureText(value: string): string {
  return value
    .replace(
      /(^|[\s,./(-])([a-z])/g,
      (_, separator, letter) => separator + letter.toUpperCase(),
    )
    .replace(/\b(fc|afc|jfc|utd|uk)\b/gi, (word) => word.toUpperCase());
}

export default function EditFixtureScreen() {
  const router = useRouter();

  const { fixtureId, date: calendarDate } = useLocalSearchParams<{ fixtureId?: string; date?: string }>();

  const { activeTeam, getDefaultTeamVenue, getTeamHomeVenues } = useClubs();

  const defaultVenue = activeTeam ? getDefaultTeamVenue(activeTeam.id) : null;

  const homeVenues = activeTeam ? getTeamHomeVenues(activeTeam.id) : [];

  const { createFixture, updateFixture, getFixtureById, activeTeamFixtures } = useFixtures();

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);
  const styles = createStyles(theme);

  const existingFixture = fixtureId ? getFixtureById(fixtureId) : null;

  const isEditing = Boolean(fixtureId);
  const initialDate = useRef(displayMatchDate(existingFixture?.date ??
    (!isEditing && typeof calendarDate === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(calendarDate) ? calendarDate : ""))).current;

  // ========================================
  // FORM STATE
  // ========================================

  const [opposition, setOpposition] = useState(
    existingFixture?.opposition ?? "",
  );

  const [fixtureType, setFixtureType] = useState<FixtureType>(
    existingFixture?.fixtureType ?? "league",
  );

  const [location, setLocation] = useState<FixtureLocation>(
    existingFixture?.location ?? "home",
  );

  const [date, setDate] = useState(
    initialDate,
  );

  const [startTime, setStartTime] = useState(existingFixture?.startTime ?? "");

  const [arrivalTime, setArrivalTime] = useState(
    existingFixture?.arrivalTime ?? "",
  );

  const [endTime] = useState(existingFixture?.endTime ?? "");

  const [timeZone] = useState(existingFixture?.timeZone ?? "Europe/London");

  const initialVenue = useRef(
    isEditing ? existingFixture : defaultVenue,
  ).current;

  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(
    isEditing ? null : (defaultVenue?.id ?? null),
  );

  const [venue, setVenue] = useState(
    isEditing ? (existingFixture?.venue ?? "") : (defaultVenue?.name ?? ""),
  );

  const [address, setAddress] = useState(initialVenue?.address ?? "");

  const [postcode, setPostcode] = useState(initialVenue?.postcode ?? "");

  const [pitchInformation, setPitchInformation] = useState(
    initialVenue?.pitchInformation ?? "",
  );

  const [kitRequirements, setKitRequirements] = useState(
    existingFixture?.kitRequirements ?? "",
  );

  const [notes, setNotes] = useState(existingFixture?.notes ?? "");

  const [error, setError] = useState("");

  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [savedFixtureId, setSavedFixtureId] = useState<string | null>(null);

  const submissionLock = useRef(false);

  const normalise = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const seenVenues = new Set<string>();
  const awayVenues = location === "away" && opposition.trim() !== ""
    ? [...activeTeamFixtures]
        .filter((item) => item.id !== existingFixture?.id && item.location === "away" &&
          normalise(item.opposition) === normalise(opposition) &&
          Boolean(item.venue.trim() && item.address.trim() && item.postcode.trim()))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .filter((item) => {
          const key = JSON.stringify([item.venue, item.address, item.postcode, item.pitchInformation].map(normalise));
          if (seenVenues.has(key)) return false;
          seenVenues.add(key);
          return true;
        })
    : [];

  // ========================================
  // UNSAVED CHANGES
  // ========================================

  const hasChanges =
    opposition !== (existingFixture?.opposition ?? "") ||
    fixtureType !== (existingFixture?.fixtureType ?? "league") ||
    location !== (existingFixture?.location ?? "home") ||
    date !== initialDate ||
    startTime !== (existingFixture?.startTime ?? "") ||
    arrivalTime !== (existingFixture?.arrivalTime ?? "") ||
    endTime !== (existingFixture?.endTime ?? "") ||
    timeZone !== (existingFixture?.timeZone ?? "Europe/London") ||
    venue !==
      (isEditing
        ? (existingFixture?.venue ?? "")
        : initialVenue && "name" in initialVenue
          ? initialVenue.name
          : "") ||
    address !== (initialVenue?.address ?? "") ||
    postcode !== (initialVenue?.postcode ?? "") ||
    pitchInformation !== (initialVenue?.pitchInformation ?? "") ||
    kitRequirements !== (existingFixture?.kitRequirements ?? "") ||
    notes !== (existingFixture?.notes ?? "");

  // ========================================
  // NAVIGATION
  // ========================================

  function applyVenue(savedVenue: Venue | null) {
    setSelectedVenueId(savedVenue?.id ?? null);
    setVenue(savedVenue?.name ?? "");
    setAddress(savedVenue?.address ?? "");
    setPostcode(savedVenue?.postcode ?? "");
    setPitchInformation(savedVenue?.pitchInformation ?? "");
  }

  function handleLocationChange(nextLocation: FixtureLocation) {
    if (nextLocation === location) {
      return;
    }

    setLocation(nextLocation);

    applyVenue(nextLocation === "home" ? defaultVenue : null);
  }

  function handleReturn() {
    if (hasChanges && !savedFixtureId) {
      setConfirmDiscard(true);
      return;
    }

    router.dismissTo("/fixtures");
  }

  // ========================================
  // SAVE FIXTURE
  // ========================================

  function handleSave() {
    if (submissionLock.current || savedFixtureId) {
      return;
    }

    setError("");

    if (!activeTeam || activeTeam.status !== "active") {
      setError("Select a valid active team.");
      return;
    }

    if (isEditing && !existingFixture) {
      setError("The selected fixture is unavailable.");
      return;
    }

    submissionLock.current = true;

    try {
      const input: CreateFixtureInput = {
        teamId: activeTeam.id,
        season: activeTeam.season,

        opposition: opposition.trim(),
        fixtureType,
        location,

        date: parseMatchDate(date),
        startTime: startTime.trim(),

        arrivalTime: arrivalTime.trim() || null,
        endTime:
          endTime.trim() && endTime.trim() > startTime.trim()
            ? endTime.trim()
            : null,

        timeZone: timeZone.trim(),

        venue: venue.trim(),
        address: address.trim(),
        postcode: postcode.trim(),

        pitchInformation: pitchInformation.trim(),
        kitRequirements: kitRequirements.trim(),
        notes: notes.trim(),
      };

      const fixture = existingFixture
        ? updateFixture(existingFixture.id, input)
        : createFixture(input);

      setSavedFixtureId(fixture.id);
    } catch (caughtError) {
      submissionLock.current = false;

      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to save the fixture.",
      );
    }
  }

  // ========================================
  // FORM FIELD HELPER
  // ========================================

  function renderField(
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder: string,
    multiline = false,
  ) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>

        <TextInput
          style={[styles.input, multiline && styles.multilineInput]}
          value={value}
          onChangeText={(value) => {
            if (label.includes("Date") || label.includes("Time")) {
              onChangeText(value);
            } else if (label.toLowerCase().includes("postcode")) {
              onChangeText(value.toUpperCase());
            } else {
              if (label === "Kit Requirements" || label === "Match Notes") {
                onChangeText(
                  value.replace(
                    /(^\s*|\.\s+)([a-z])/g,
                    (_, prefix, letter) => prefix + letter.toUpperCase(),
                  ),
                );
              } else {
                onChangeText(formatFixtureText(value));
              }
            }
          }}
          placeholder={placeholder}
          placeholderTextColor={theme.secondaryText}
          accessibilityLabel={label}
          multiline={multiline}
          autoCorrect={false}
          keyboardType={
            label === "Match Date *" ||
            label === "Kick-off Time *" ||
            label === "Meet Time"
              ? "number-pad"
              : "default"
          }
        />
      </View>
    );
  }

  // ========================================
  // INVALID TEAM OR FIXTURE
  // ========================================

  if (
    !activeTeam ||
    activeTeam.status !== "active" ||
    (isEditing && !existingFixture)
  ) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>Fixture Unavailable</Text>

        <Text style={styles.description}>
          Select an active team and a valid fixture.
        </Text>

        <ActionButton
          label="Return to Fixtures"
          onPress={() => router.dismissTo("/fixtures")}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ========================================
  // SAVE CONFIRMATION
  // ========================================

  if (savedFixtureId) {
    const savedFixture = getFixtureById(savedFixtureId);

    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <View style={styles.card}>
          <Text style={styles.successIcon}>✓</Text>

          <Text style={styles.title}>
            {savedFixture
              ? isEditing
                ? "Fixture Updated"
                : "Fixture Created"
              : "Fixture Could Not Be Confirmed"}
          </Text>

          {savedFixture && (
            <>
              <Text style={styles.sectionTitle}>
                {activeTeam.name} vs {savedFixture.opposition}
              </Text>

              <Text style={styles.description}>
                {new Date(`${savedFixture.date}T12:00:00`).toLocaleDateString(
                  "en-GB",
                  {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  },
                )}
              </Text>

              <Text style={styles.description}>
                Kick-off: {savedFixture.startTime}
              </Text>

              <Text style={styles.description}>
                Venue: {savedFixture.venue || "To be confirmed"}
              </Text>

              <Text style={styles.description}>
                Player availability is linked automatically to this fixture.
              </Text>
            </>
          )}
        </View>

        <ActionButton
          label="Return to Fixtures"
          onPress={() => router.dismissTo("/fixtures")}
          variant="primary"
          clubId={clubId}
        />
      </ScrollView>
    );
  }

  // ========================================
  // MAIN FORM
  // ========================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>
        {isEditing ? "Edit Fixture" : "Create Fixture"}
      </Text>

      <Text style={styles.description}>
        {activeTeam.name} · {activeTeam.season}
      </Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Match Information</Text>

        {renderField(
          "Opposition *",
          opposition,
          setOpposition,
          "Enter opposition team",
        )}

        <Text style={styles.label}>Fixture Type</Text>

        <View style={styles.options}>
          {fixtureTypes.map((option) => (
            <ActionButton
              key={option.value}
              label={option.label}
              onPress={() => setFixtureType(option.value)}
              variant={fixtureType === option.value ? "primary" : "neutral"}
              clubId={clubId}
            />
          ))}
        </View>

        <Text style={styles.label}>Home or Away</Text>

        <View style={styles.options}>
          {fixtureLocations.map((option) => (
            <ActionButton
              key={option.value}
              label={option.label}
              onPress={() => handleLocationChange(option.value)}
              variant={location === option.value ? "primary" : "neutral"}
              clubId={clubId}
            />
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Date and Times</Text>

        {renderField(
          "Match Date *",
          date,
          (value) => setDate(formatDateInput(value)),
          "DD/MM/YY",
        )}

        {renderField(
          "Kick-off Time *",
          startTime,
          (value) => setStartTime(formatTimeInput(value)),
          "HH:MM — 24-hour format",
        )}

        {renderField(
          "Meet Time",
          arrivalTime,
          (value) => setArrivalTime(formatTimeInput(value)),
          "HH:MM",
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Venue Information</Text>

        {location === "home" && (
          <>
            <Text style={styles.label}>Saved Home Venues</Text>

            {homeVenues.length === 0 && (
              <Text style={styles.description}>
                No home venues assigned. Enter the venue manually.
              </Text>
            )}

            {homeVenues.map((item) => (
              <ActionButton
                key={item.id}
                label={
                  item.name + (item.id === defaultVenue?.id ? " (Default)" : "")
                }
                onPress={() => applyVenue(item)}
                variant={selectedVenueId === item.id ? "primary" : "neutral"}
                clubId={clubId}
              />
            ))}

            <ActionButton
              label="Other Venue — Enter Manually"
              onPress={() => applyVenue(null)}
              variant={selectedVenueId === null ? "primary" : "neutral"}
              clubId={clubId}
            />

            <Text style={styles.description}>
              Venue details can be adjusted for this fixture. Saved club venues
              will not be changed.
            </Text>
          </>
        )}

        {awayVenues.length > 0 && (
          <>
            <Text style={styles.label}>Previously Used Away Venues</Text>
            <Text style={styles.description}>Select a venue to reuse its details, or enter a different venue below.</Text>
            {awayVenues.map((item) => (
              <ActionButton
                key={item.id}
                label={`${item.venue} — ${item.postcode}`}
                onPress={() => {
                  setSelectedVenueId(null);
                  setVenue(item.venue);
                  setAddress(item.address);
                  setPostcode(item.postcode);
                  setPitchInformation(item.pitchInformation);
                }}
                variant="neutral"
                clubId={clubId}
              />
            ))}
          </>
        )}

        {renderField(
          "Venue",
          venue,
          (value) => {
            setSelectedVenueId(null);
            setVenue(value);
          },
          "Enter venue name",
        )}

        {renderField(
          "Address",
          address,
          setAddress,
          "Enter venue address",
          true,
        )}

        {renderField(
          "Postcode",
          postcode,
          (value) => setPostcode(value.toUpperCase()),
          "Enter postcode",
        )}

        {renderField(
          "Pitch Information",
          pitchInformation,
          setPitchInformation,
          "Pitch number or surface",
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Additional Information</Text>

        {renderField(
          "Kit Requirements",
          kitRequirements,
          setKitRequirements,
          "Home kit, away kit, etc.",
          true,
        )}

        {renderField(
          "Match Notes",
          notes,
          setNotes,
          "Additional information for players",
          true,
        )}
      </View>

      <View style={styles.notice}>
        <Text style={styles.description}>
          {isEditing
            ? "Important scheduling changes will require players to reconfirm their availability."
            : "All active registered team players will automatically be included in the availability list."}
        </Text>
      </View>

      {error !== "" && (
        <View style={styles.card}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {confirmDiscard ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Discard Changes?</Text>

          <Text style={styles.description}>
            Your unsaved fixture information will be lost.
          </Text>

          <ActionButton
            label="Discard Changes"
            onPress={() => router.dismissTo("/fixtures")}
            variant="neutral"
          />

          <ActionButton
            label="Continue Editing"
            onPress={() => setConfirmDiscard(false)}
            variant="primary"
            clubId={clubId}
          />
        </View>
      ) : (
        <>
          <ActionButton
            label={isEditing ? "Save Fixture Changes" : "Create Fixture"}
            onPress={handleSave}
            variant="primary"
            clubId={clubId}
          />

          <ActionButton
            label="Return to Fixtures"
            onPress={handleReturn}
            variant="neutral"
          />
        </>
      )}
    </ScrollView>
  );
}

// ==========================================
// STYLES
// ==========================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },

    container: {
      width: "100%",
      maxWidth: layout.screenMaxWidth,
      alignSelf: "center",
      padding: spacing.xl,
      paddingBottom: spacing.xxxl,
      gap: spacing.lg,
    },

    title: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
    },

    sectionTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 22,
    },

    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },

    field: {
      gap: spacing.sm,
    },

    label: {
      color: theme.text,
      fontSize: fontSize.sm,
      fontWeight: "600",
    },

    input: {
      backgroundColor: theme.background,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: radius.md,
      padding: spacing.md,
      color: theme.text,
      fontSize: fontSize.md,
      minHeight: 48,
    },

    multilineInput: {
      minHeight: 90,
      textAlignVertical: "top",
    },

    options: {
      gap: spacing.sm,
    },

    notice: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.md,
      padding: spacing.lg,
    },

    errorText: {
      color: "#DC2626",
      fontWeight: "600",
      fontSize: fontSize.sm,
    },

    successIcon: {
      fontSize: 48,
      color: theme.success,
      textAlign: "center",
    },
  });
}
