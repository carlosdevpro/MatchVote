import type {
  CalendarEventStatus,
  CreateTeamEventInput,
  TeamEvent,
  TeamEventRecurrence,
  TeamEventType,
} from "../types";

// ==========================================
// SUPPORTED EVENT TYPES
// ==========================================

const eventTypes: TeamEventType[] = [
  "training",
  "tournament",
  "meeting",
  "social",
  "presentation",
  "other",
];

// ==========================================
// DATE AND TIME HELPERS
// ==========================================

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

// ==========================================
// UNIQUE IDENTIFIERS
// ==========================================

function generateId(prefix: string, existingIds: string[]): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    const id =
      `${prefix}-${Date.now()}-` + Math.random().toString(36).slice(2, 10);

    if (!existingIds.includes(id)) {
      return id;
    }
  }

  throw new Error("Unable to generate a unique event reference.");
}

// ==========================================
// EVENT VALIDATION
// ==========================================

export function validateTeamEventInput(
  input: CreateTeamEventInput,
): CreateTeamEventInput {
  const cleaned: CreateTeamEventInput = {
    ...input,

    teamId: input.teamId.trim(),
    season: input.season.trim(),
    title: input.title.trim(),

    venue: input.venue.trim(),
    address: input.address.trim(),
    postcode: input.postcode.trim().toUpperCase(),

    pitchInformation: input.pitchInformation.trim(),
    accessInstructions: input.accessInstructions.trim(),
    kitRequirements: input.kitRequirements.trim(),
    notes: input.notes.trim(),
    timeZone: input.timeZone.trim(),
  };

  if (!cleaned.teamId) {
    throw new Error("A team must be selected.");
  }

  const seasonMatch = /^(\d{4})\/(\d{2})$/.exec(cleaned.season);

  if (
    !seasonMatch ||
    (Number(seasonMatch[1]) + 1) % 100 !== Number(seasonMatch[2])
  ) {
    throw new Error("Enter a valid football season.");
  }

  if (!eventTypes.includes(cleaned.eventType)) {
    throw new Error("Select a valid event type.");
  }

  if (cleaned.title.length < 2 || cleaned.title.length > 100) {
    throw new Error("Event name must contain between 2 and 100 characters.");
  }

  if (!isValidDate(cleaned.date)) {
    throw new Error("Enter a valid event start date.");
  }

  if (!isValidDate(cleaned.endDate)) {
    throw new Error("Enter a valid event end date.");
  }

  if (cleaned.endDate < cleaned.date) {
    throw new Error("The end date cannot be before the start date.");
  }

  if (!["scheduled", "all_day", "to_be_confirmed"].includes(cleaned.timeMode)) {
    throw new Error("Select a valid event time option.");
  }

  if (cleaned.timeMode === "scheduled") {
    if (!cleaned.startTime || !isValidTime(cleaned.startTime)) {
      throw new Error("Enter a valid start time.");
    }

    if (cleaned.arrivalTime !== null) {
      if (!isValidTime(cleaned.arrivalTime)) {
        throw new Error("Enter a valid arrival time.");
      }

      if (cleaned.arrivalTime > cleaned.startTime) {
        throw new Error("Arrival time cannot be after the start time.");
      }
    }

    if (cleaned.endTime !== null) {
      if (!isValidTime(cleaned.endTime)) {
        throw new Error("Enter a valid finish time.");
      }

      if (
        cleaned.date === cleaned.endDate &&
        cleaned.endTime <= cleaned.startTime
      ) {
        throw new Error("Finish time must be after the start time.");
      }
    }
  } else {
    cleaned.startTime = null;
    cleaned.arrivalTime = null;
    cleaned.endTime = null;
  }

  if (!cleaned.timeZone) {
    throw new Error("An event time zone is required.");
  }

  try {
    new Intl.DateTimeFormat("en-GB", {
      timeZone: cleaned.timeZone,
    }).format(new Date());
  } catch {
    throw new Error("The event time zone is invalid.");
  }

  if (cleaned.venue.length > 100) {
    throw new Error("Venue name is too long.");
  }

  if (cleaned.address.length > 300) {
    throw new Error("Venue address is too long.");
  }

  if (cleaned.postcode.length > 20) {
    throw new Error("Postcode is too long.");
  }

  if (cleaned.pitchInformation.length > 500) {
    throw new Error("Pitch information is too long.");
  }

  if (cleaned.accessInstructions.length > 1000) {
    throw new Error("Access instructions are too long.");
  }

  if (cleaned.kitRequirements.length > 500) {
    throw new Error("Kit requirements are too long.");
  }

  if (cleaned.notes.length > 2000) {
    throw new Error("Event notes are too long.");
  }

  if (typeof cleaned.requiresAvailability !== "boolean") {
    throw new Error("Select whether player availability is required.");
  }

  return cleaned;
}

// ==========================================
// DUPLICATE EVENT CHECK
// ==========================================

function ensureNoDuplicate(
  input: CreateTeamEventInput,
  existingEvents: TeamEvent[],
  excludedEventId?: string,
): void {
  const duplicate = existingEvents.some(
    (event) =>
      event.id !== excludedEventId &&
      event.status !== "removed" &&
      event.status !== "cancelled" &&
      event.teamId === input.teamId &&
      event.season === input.season &&
      event.eventType === input.eventType &&
      event.title.trim().toLowerCase() === input.title.trim().toLowerCase() &&
      event.date === input.date &&
      event.startTime === input.startTime,
  );

  if (duplicate) {
    throw new Error(
      `An event named "${input.title}" already exists on ${input.date}.`,
    );
  }
}

// ==========================================
// CREATE INDIVIDUAL EVENT
// ==========================================

export function createTeamEvent(
  input: CreateTeamEventInput,
  userId: string,
  existingEvents: TeamEvent[],
  seriesId: string | null = null,
): TeamEvent {
  const cleaned = validateTeamEventInput(input);

  if (!userId.trim()) {
    throw new Error("An event creator is required.");
  }

  ensureNoDuplicate(cleaned, existingEvents);

  const now = new Date().toISOString();

  return {
    ...cleaned,

    id: generateId(
      "MVE",
      existingEvents.map((event) => event.id),
    ),

    status: "scheduled",

    seriesId,

    scheduleVersion: 1,

    createdAt: now,
    createdBy: userId,

    updatedAt: now,
    updatedBy: userId,
  };
}

// ==========================================
// CREATE RECURRING EVENTS
// ==========================================

export function createRecurringTeamEvents(
  input: CreateTeamEventInput,
  recurrence: TeamEventRecurrence,
  userId: string,
  existingEvents: TeamEvent[],
): TeamEvent[] {
  const cleaned = validateTeamEventInput(input);

  if (recurrence.frequency === "none") {
    return [createTeamEvent(cleaned, userId, existingEvents)];
  }

  if (
    recurrence.frequency !== "weekly" &&
    recurrence.frequency !== "fortnightly"
  ) {
    throw new Error("Select a valid repeat frequency.");
  }

  if (!recurrence.repeatUntil || !isValidDate(recurrence.repeatUntil)) {
    throw new Error("Select a valid recurrence end date.");
  }

  if (recurrence.repeatUntil < cleaned.endDate) {
    throw new Error(
      "The repeat end date cannot be before the first event finishes.",
    );
  }

  const interval = recurrence.frequency === "weekly" ? 7 : 14;

  const duration =
    (new Date(`${cleaned.endDate}T00:00:00Z`).getTime() -
      new Date(`${cleaned.date}T00:00:00Z`).getTime()) /
    86400000;

  if (duration >= interval) {
    throw new Error("Recurring events cannot overlap one another.");
  }

  const seriesId = generateId(
    "MVS",
    existingEvents
      .map((event) => event.seriesId)
      .filter((id): id is string => id !== null),
  );

  const generatedEvents: TeamEvent[] = [];

  let nextDate = cleaned.date;

  while (addDays(nextDate, duration) <= recurrence.repeatUntil) {
    if (generatedEvents.length >= 104) {
      throw new Error(
        "A recurring series cannot contain more than 104 events.",
      );
    }

    const nextEvent = createTeamEvent(
      {
        ...cleaned,

        date: nextDate,

        endDate: addDays(nextDate, duration),
      },

      userId,

      [...existingEvents, ...generatedEvents],

      seriesId,
    );

    generatedEvents.push(nextEvent);

    nextDate = addDays(nextDate, interval);
  }

  return generatedEvents;
}

// ==========================================
// DETECT IMPORTANT EVENT CHANGES
// ==========================================

function hasScheduleChanged(
  existing: TeamEvent,
  input: CreateTeamEventInput,
): boolean {
  return (
    existing.date !== input.date ||
    existing.endDate !== input.endDate ||
    existing.timeMode !== input.timeMode ||
    existing.startTime !== input.startTime ||
    existing.arrivalTime !== input.arrivalTime ||
    existing.endTime !== input.endTime ||
    existing.timeZone !== input.timeZone ||
    existing.venueId !== input.venueId ||
    existing.venue !== input.venue ||
    existing.address !== input.address ||
    existing.postcode !== input.postcode ||
    existing.pitchInformation !== input.pitchInformation ||
    existing.accessInstructions !== input.accessInstructions ||
    existing.requiresAvailability !== input.requiresAvailability ||
    existing.eventType !== input.eventType ||
    existing.title !== input.title
  );
}

// ==========================================
// UPDATE EXISTING EVENT
// ==========================================

export function updateTeamEvent(
  existing: TeamEvent,
  input: CreateTeamEventInput,
  userId: string,
  existingEvents: TeamEvent[],
): TeamEvent {
  if (existing.status !== "scheduled" && existing.status !== "postponed") {
    throw new Error("This event can no longer be edited.");
  }

  if (!userId.trim()) {
    throw new Error("An event editor is required.");
  }

  const cleaned = validateTeamEventInput(input);

  if (
    existing.teamId !== cleaned.teamId ||
    existing.season !== cleaned.season
  ) {
    throw new Error(
      "An event cannot be transferred to another team or season.",
    );
  }

  ensureNoDuplicate(cleaned, existingEvents, existing.id);

  const scheduleChanged = hasScheduleChanged(existing, cleaned);

  return {
    ...existing,
    ...cleaned,

    scheduleVersion: scheduleChanged
      ? existing.scheduleVersion + 1
      : existing.scheduleVersion,

    updatedAt: new Date().toISOString(),

    updatedBy: userId,
  };
}

// ==========================================
// EVENT STATUS MANAGEMENT
// ==========================================

const allowedStatusChanges: Record<CalendarEventStatus, CalendarEventStatus[]> =
  {
    scheduled: ["postponed", "cancelled", "completed", "removed"],

    postponed: ["scheduled", "cancelled", "removed"],

    cancelled: ["removed"],

    completed: [],

    removed: [],
  };

export function updateTeamEventStatus(
  existing: TeamEvent,
  nextStatus: CalendarEventStatus,
  userId: string,
): TeamEvent {
  if (!userId.trim()) {
    throw new Error("An event editor is required.");
  }

  if (!allowedStatusChanges[existing.status].includes(nextStatus)) {
    throw new Error("This event status change is not permitted.");
  }

  const requiresReconfirmation =
    nextStatus === "postponed" || nextStatus === "scheduled";

  return {
    ...existing,

    status: nextStatus,

    scheduleVersion: requiresReconfirmation
      ? existing.scheduleVersion + 1
      : existing.scheduleVersion,

    updatedAt: new Date().toISOString(),

    updatedBy: userId,
  };
}

// ==========================================
// RETRIEVE TEAM EVENTS
// ==========================================

export function getTeamEvents(
  teamId: string,
  season: string,
  events: TeamEvent[],
): TeamEvent[] {
  return events
    .filter(
      (event) =>
        event.teamId === teamId &&
        event.season === season &&
        event.status !== "removed",
    )
    .sort((a, b) =>
      `${a.date}T${a.startTime ?? "00:00"}`.localeCompare(
        `${b.date}T${b.startTime ?? "00:00"}`,
      ),
    );
}

// ==========================================
// RETRIEVE EVENTS FOR A CALENDAR DATE
// ==========================================

export function getEventsForDate(
  date: string,
  events: TeamEvent[],
): TeamEvent[] {
  if (!isValidDate(date)) {
    return [];
  }

  return events.filter(
    (event) =>
      event.status !== "removed" && event.date <= date && event.endDate >= date,
  );
}

// ==========================================
// RETRIEVE EVENTS IN A RECURRING SERIES
// ==========================================

export function getFutureSeriesEvents(
  selectedEvent: TeamEvent,
  events: TeamEvent[],
): TeamEvent[] {
  if (!selectedEvent.seriesId) {
    return [];
  }

  return events
    .filter(
      (event) =>
        event.seriesId === selectedEvent.seriesId &&
        event.teamId === selectedEvent.teamId &&
        event.season === selectedEvent.season &&
        event.date >= selectedEvent.date &&
        (event.status === "scheduled" || event.status === "postponed"),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}
