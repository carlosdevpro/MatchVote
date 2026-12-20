import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";

import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { useTeamEvents } from "../context/TeamEventContext";
import { useAppTheme } from "../hooks/useAppTheme";

import type {
  CreateTeamEventInput,
  TeamEventRepeatFrequency,
  TeamEventTimeMode,
  TeamEventType,
  Venue,
} from "../types";

const eventTypes: {
  value: TeamEventType;
  label: string;
}[] = [
  { value: "training", label: "Training Session" },
  { value: "tournament", label: "Tournament" },
  { value: "meeting", label: "Team Meeting" },
  { value: "social", label: "Social Event" },
  { value: "presentation", label: "Presentation" },
  { value: "other", label: "Other Event" },
];

const timeModes: {
  value: TeamEventTimeMode;
  label: string;
}[] = [
  { value: "scheduled", label: "Scheduled Times" },
  { value: "all_day", label: "All Day" },
  {
    value: "to_be_confirmed",
    label: "Times To Be Confirmed",
  },
];

const repeatOptions: {
  value: TeamEventRepeatFrequency;
  label: string;
}[] = [
  { value: "none", label: "Does Not Repeat" },
  { value: "weekly", label: "Every Week" },
  { value: "fortnightly", label: "Every Two Weeks" },
];

function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 6);

  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 6)]
    .filter(Boolean)
    .join("/");
}

function formatTimeInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);

  return [digits.slice(0, 2), digits.slice(2, 4)].filter(Boolean).join(":");
}

function displayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return "";
  }

  return `${match[3]}/${match[2]}/${match[1].slice(2)}`;
}

function parseDate(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(value);

  if (!match) {
    throw new Error("Enter dates using DD/MM/YY.");
  }

  const result = `20${match[3]}-${match[2]}-${match[1]}`;

  const date = new Date(`${result}T00:00:00Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== result
  ) {
    throw new Error("Enter a valid calendar date.");
  }

  return result;
}

function formatTitle(value: string): string {
  return value.replace(
    /(^|[\s,./(-])([a-z])/g,
    (_, separator, letter) => separator + letter.toUpperCase(),
  );
}

function formatNotes(value: string): string {
  return value.replace(
    /(^\s*|\.\s+)([a-z])/g,
    (_, prefix, letter) => prefix + letter.toUpperCase(),
  );
}

export default function EditTeamEventScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    eventId?: string;
    date?: string;
  }>();

  const { activeTeam, getDefaultTeamVenue, getTeamHomeVenues } = useClubs();

  const { activePlayerAccount } = usePlayerAccounts();

  const { createEvents, getEventById, updateEvent } = useTeamEvents();

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  const existingEvent = eventId ? getEventById(eventId) : null;

  const isEditing = Boolean(eventId);

  const canManage =
    __DEV__ && !activePlayerAccount && activeTeam?.status === "active";

  const defaultVenue =
    canManage && activeTeam ? getDefaultTeamVenue(activeTeam.id) : null;

  const homeVenues =
    canManage && activeTeam ? getTeamHomeVenues(activeTeam.id) : [];

  const initialDate =
    typeof params.date === "string" ? displayDate(params.date) : "";

  const [eventType, setEventType] = useState<TeamEventType>(
    existingEvent?.eventType ?? "training",
  );

  const [title, setTitle] = useState(existingEvent?.title ?? "Team Training");

  const [date, setDate] = useState(
    existingEvent ? displayDate(existingEvent.date) : initialDate,
  );

  const [multiDay, setMultiDay] = useState(
    existingEvent ? existingEvent.endDate !== existingEvent.date : false,
  );

  const [endDate, setEndDate] = useState(
    existingEvent ? displayDate(existingEvent.endDate) : initialDate,
  );

  const [timeMode, setTimeMode] = useState<TeamEventTimeMode>(
    existingEvent?.timeMode ?? "scheduled",
  );

  const [startTime, setStartTime] = useState(existingEvent?.startTime ?? "");

  const [arrivalTime, setArrivalTime] = useState(
    existingEvent?.arrivalTime ?? "",
  );

  const [endTime, setEndTime] = useState(existingEvent?.endTime ?? "");

  const [venueId, setVenueId] = useState<string | null>(
    existingEvent ? existingEvent.venueId : (defaultVenue?.id ?? null),
  );

  const [venue, setVenue] = useState(
    existingEvent ? existingEvent.venue : (defaultVenue?.name ?? ""),
  );

  const [address, setAddress] = useState(
    existingEvent ? existingEvent.address : (defaultVenue?.address ?? ""),
  );

  const [postcode, setPostcode] = useState(
    existingEvent ? existingEvent.postcode : (defaultVenue?.postcode ?? ""),
  );

  const [pitchInformation, setPitchInformation] = useState(
    existingEvent
      ? existingEvent.pitchInformation
      : (defaultVenue?.pitchInformation ?? ""),
  );

  const [accessInstructions, setAccessInstructions] = useState(
    existingEvent
      ? existingEvent.accessInstructions
      : (defaultVenue?.accessInstructions ?? ""),
  );

  const [kitRequirements, setKitRequirements] = useState(
    existingEvent?.kitRequirements ?? "",
  );

  const [notes, setNotes] = useState(existingEvent?.notes ?? "");

  const [requiresAvailability, setRequiresAvailability] = useState(
    existingEvent?.requiresAvailability ?? true,
  );

  const [frequency, setFrequency] = useState<TeamEventRepeatFrequency>("none");

  const [repeatUntil, setRepeatUntil] = useState("");

  const [error, setError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [savedCount, setSavedCount] = useState(0);

  const submissionLock = useRef(false);

  const formSnapshot = JSON.stringify({
    eventType,
    title,
    date,
    multiDay,
    endDate,
    timeMode,
    startTime,
    arrivalTime,
    endTime,
    venueId,
    venue,
    address,
    postcode,
    pitchInformation,
    accessInstructions,
    kitRequirements,
    notes,
    requiresAvailability,
    frequency,
    repeatUntil,
  });

  const initialSnapshot = useRef(formSnapshot);

  const hasChanges = initialSnapshot.current !== formSnapshot;

  function changeEventType(nextType: TeamEventType) {
    const previousLabel = eventTypes.find(
      (item) => item.value === eventType,
    )?.label;

    const nextLabel =
      eventTypes.find((item) => item.value === nextType)?.label ?? "";

    if (!title.trim() || title === previousLabel || title === "Team Training") {
      setTitle(nextType === "training" ? "Team Training" : nextLabel);
    }

    setEventType(nextType);
  }

  function applyVenue(savedVenue: Venue | null) {
    setVenueId(savedVenue?.id ?? null);
    setVenue(savedVenue?.name ?? "");
    setAddress(savedVenue?.address ?? "");
    setPostcode(savedVenue?.postcode ?? "");

    setPitchInformation(savedVenue?.pitchInformation ?? "");

    setAccessInstructions(savedVenue?.accessInstructions ?? "");
  }

  function returnToCalendar() {
    router.dismissTo("/team-calendar");
  }

  function handleReturn() {
    if (hasChanges && !savedCount) {
      setConfirmDiscard(true);
      return;
    }

    returnToCalendar();
  }

  function handleSave() {
    if (submissionLock.current) {
      return;
    }

    setError("");

    if (!canManage || !activeTeam) {
      setError("Select an active team first.");
      return;
    }

    if (isEditing && !existingEvent) {
      setError("This event is no longer available.");
      return;
    }

    submissionLock.current = true;

    try {
      const parsedDate = parseDate(date);

      const input: CreateTeamEventInput = {
        teamId: activeTeam.id,
        season: activeTeam.season,

        eventType,
        title,

        date: parsedDate,

        endDate: multiDay ? parseDate(endDate) : parsedDate,

        timeMode,

        startTime: timeMode === "scheduled" ? startTime || null : null,

        arrivalTime: timeMode === "scheduled" ? arrivalTime || null : null,

        endTime: timeMode === "scheduled" ? endTime || null : null,

        timeZone: existingEvent?.timeZone ?? "Europe/London",

        venueId,
        venue,
        address,
        postcode,

        pitchInformation,
        accessInstructions,
        kitRequirements,
        notes,

        requiresAvailability,
      };

      if (existingEvent) {
        updateEvent(existingEvent.id, input);

        setSavedCount(1);
      } else {
        const created = createEvents(input, {
          frequency,

          repeatUntil: frequency === "none" ? null : parseDate(repeatUntil),
        });

        setSavedCount(created.length);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save the calendar event.",
      );

      submissionLock.current = false;
    }
  }

  function renderField(
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder = "",
    multiline = false,
    numeric = false,
  ) {
    return (
      <View style={styles.field}>
        <Text style={[styles.label, { color: theme.text }]}>{label}</Text>

        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.secondaryText}
          multiline={multiline}
          keyboardType={numeric ? "number-pad" : "default"}
          autoCorrect={false}
          style={[
            styles.input,
            {
              color: theme.text,
              backgroundColor: theme.background,
              borderColor: theme.border,
            },
            multiline && styles.multiline,
          ]}
        />
      </View>
    );
  }

  function renderOption(label: string, selected: boolean, onPress: () => void) {
    return (
      <ActionButton
        key={label}
        label={selected ? `✓ ${label}` : label}
        onPress={onPress}
        variant={selected ? "primary" : "neutral"}
        clubId={clubId}
      />
    );
  }

  function renderHeading(label: string) {
    return (
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{label}</Text>
    );
  }

  function renderDescription(label: string) {
    return (
      <Text style={[styles.description, { color: theme.secondaryText }]}>
        {label}
      </Text>
    );
  }

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
  ];

  if (!canManage || !activeTeam || (isEditing && !existingEvent)) {
    return (
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.container}
      >
        {renderHeading("Event Unavailable")}

        {renderDescription("Select an active team to manage calendar events.")}

        <ActionButton
          label="Return to Team Calendar"
          onPress={returnToCalendar}
          variant="neutral"
          clubId={clubId}
        />
      </ScrollView>
    );
  }

  if (savedCount > 0) {
    return (
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.container}
      >
        <View style={cardStyle}>
          {renderHeading(
            isEditing
              ? "Event Updated"
              : savedCount === 1
                ? "Event Created"
                : "Recurring Events Created",
          )}

          {renderDescription(
            isEditing
              ? `${title} has been updated.`
              : `${savedCount} calendar ${
                  savedCount === 1 ? "event" : "events"
                } created successfully.`,
          )}

          <ActionButton
            label="Return to Team Calendar"
            onPress={returnToCalendar}
            variant="primary"
            clubId={clubId}
          />
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.title, { color: theme.text }]}>
        {isEditing ? "Edit Calendar Event" : "Create Calendar Event"}
      </Text>

      {renderDescription(
        `${activeTeam.ageGroup} ${activeTeam.name} • ${activeTeam.season}`,
      )}

      <View style={cardStyle}>
        {renderHeading("Event Information")}

        {eventTypes.map((option) =>
          renderOption(option.label, eventType === option.value, () =>
            changeEventType(option.value),
          ),
        )}

        {renderField(
          "Event Name *",
          title,
          (value) => setTitle(formatTitle(value)),
          "Enter event name",
        )}
      </View>

      <View style={cardStyle}>
        {renderHeading("Dates and Times")}

        {renderField(
          "Event Date *",
          date,
          (value) => setDate(formatDateInput(value)),
          "DD/MM/YY",
          false,
          true,
        )}

        {renderOption("Single-Day Event", !multiDay, () => setMultiDay(false))}

        {renderOption("Multi-Day Event", multiDay, () => {
          if (!multiDay) {
            setEndDate(date);
          }

          setMultiDay(true);
        })}

        {multiDay &&
          renderField(
            "End Date *",
            endDate,
            (value) => setEndDate(formatDateInput(value)),
            "DD/MM/YY",
            false,
            true,
          )}

        {timeModes.map((option) =>
          renderOption(option.label, timeMode === option.value, () =>
            setTimeMode(option.value),
          ),
        )}

        {timeMode === "scheduled" && (
          <>
            {renderField(
              "Start Time *",
              startTime,
              (value) => setStartTime(formatTimeInput(value)),
              "HH:MM",
              false,
              true,
            )}

            {renderField(
              "Arrival Time",
              arrivalTime,
              (value) => setArrivalTime(formatTimeInput(value)),
              "HH:MM",
              false,
              true,
            )}

            {renderField(
              "Finish Time",
              endTime,
              (value) => setEndTime(formatTimeInput(value)),
              "HH:MM",
              false,
              true,
            )}

            {multiDay &&
              renderDescription(
                "Start and arrival times apply to the first day. Finish time applies to the final day.",
              )}
          </>
        )}
      </View>

      {!isEditing && (
        <View style={cardStyle}>
          {renderHeading("Repeat Event")}

          {repeatOptions.map((option) =>
            renderOption(option.label, frequency === option.value, () =>
              setFrequency(option.value),
            ),
          )}

          {frequency !== "none" && (
            <>
              {renderField(
                "Repeat Until *",
                repeatUntil,
                (value) => setRepeatUntil(formatDateInput(value)),
                "DD/MM/YY",
                false,
                true,
              )}

              {renderDescription(
                "Each session will be created as a separate calendar event within the recurring series.",
              )}
            </>
          )}
        </View>
      )}

      {isEditing && existingEvent?.seriesId && (
        <View style={cardStyle}>
          {renderHeading("Recurring Event")}

          {renderDescription(
            "Changes made here apply to this occurrence only.",
          )}
        </View>
      )}

      <View style={cardStyle}>
        {renderHeading("Venue")}

        {homeVenues.map((item) =>
          renderOption(
            `${item.name}${item.id === defaultVenue?.id ? " (Default)" : ""}`,
            venueId === item.id,
            () => applyVenue(item),
          ),
        )}

        {renderOption("Other Venue — Enter Manually", venueId === null, () =>
          applyVenue(null),
        )}

        {renderField(
          "Venue Name",
          venue,
          (value) => {
            setVenueId(null);
            setVenue(formatTitle(value));
          },
          "Enter venue name",
        )}

        {renderField(
          "Address",
          address,
          (value) => {
            setVenueId(null);
            setAddress(formatTitle(value));
          },
          "Enter venue address",
          true,
        )}

        {renderField(
          "Postcode",
          postcode,
          (value) => {
            setVenueId(null);
            setPostcode(value.toUpperCase());
          },
          "Enter postcode",
        )}

        {renderField("Pitch Information", pitchInformation, (value) => {
          setVenueId(null);
          setPitchInformation(formatTitle(value));
        })}

        {renderField(
          "Parking and Access Instructions",
          accessInstructions,
          (value) => {
            setVenueId(null);
            setAccessInstructions(formatNotes(value));
          },
          "",
          true,
        )}
      </View>

      <View style={cardStyle}>
        {renderHeading("Additional Information")}

        {renderField(
          "Kit Requirements",
          kitRequirements,
          (value) => setKitRequirements(formatNotes(value)),
          "",
          true,
        )}

        {renderField(
          "Event Notes",
          notes,
          (value) => setNotes(formatNotes(value)),
          "",
          true,
        )}
      </View>

      <View style={cardStyle}>
        {renderHeading("Player Availability")}

        {renderOption("Request Player Availability", requiresAvailability, () =>
          setRequiresAvailability(true),
        )}

        {renderOption("Availability Not Required", !requiresAvailability, () =>
          setRequiresAvailability(false),
        )}

        {renderDescription(
          "This setting will be used when event availability responses are connected.",
        )}
      </View>

      {error !== "" && (
        <Text
          accessibilityRole="alert"
          style={[styles.description, { color: theme.danger }]}
        >
          {error}
        </Text>
      )}

      {confirmDiscard ? (
        <View style={cardStyle}>
          {renderHeading("Discard Unsaved Changes?")}

          {renderDescription("Your unsaved event changes will be lost.")}

          <ActionButton
            label="Discard Changes"
            onPress={returnToCalendar}
            variant="neutral"
            clubId={clubId}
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
            label={isEditing ? "Save Event Changes" : "Create Event"}
            onPress={handleSave}
            variant="primary"
            clubId={clubId}
          />

          <ActionButton
            label="Return to Team Calendar"
            onPress={handleReturn}
            variant="neutral"
            clubId={clubId}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 800,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 40,
    gap: 12,
  },

  title: {
    fontSize: 26,
    fontWeight: "700",
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
  },

  description: {
    fontSize: 14,
    lineHeight: 21,
  },

  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },

  field: {
    gap: 6,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
  },

  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
  },

  multiline: {
    minHeight: 90,
    textAlignVertical: "top",
  },
});
