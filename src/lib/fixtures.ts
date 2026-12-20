import type {
  CalendarEventStatus,
  CreateFixtureInput,
  Fixture,
  FixtureLocation,
  FixtureType,
} from "../types";

// ==========================================
// FIXTURE VALIDATION
// ==========================================

const fixtureTypes: FixtureType[] = [
  "league",
  "cup",
  "friendly",
  "tournament",
  "other",
];

const fixtureLocations: FixtureLocation[] = ["home", "away", "neutral"];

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

function isValidTimeZone(value: string): boolean {
  if (!value.trim()) {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-GB", {
      timeZone: value,
    });

    return true;
  } catch {
    return false;
  }
}

export function validateFixtureInput(input: CreateFixtureInput): void {
  if (!input.teamId.trim()) {
    throw new Error("Select a valid team.");
  }

  if (!/^\d{4}\/\d{2}$/.test(input.season)) {
    throw new Error("Enter a valid season.");
  }

  const startYear = Number(input.season.slice(0, 4));
  const endYear = Number(input.season.slice(5));

  if ((startYear + 1) % 100 !== endYear) {
    throw new Error("The season must contain consecutive years.");
  }

  if (!input.opposition.trim()) {
    throw new Error("Enter the opposition team.");
  }

  if (!fixtureTypes.includes(input.fixtureType)) {
    throw new Error("Select a valid fixture type.");
  }

  if (!fixtureLocations.includes(input.location)) {
    throw new Error("Select a valid fixture location.");
  }

  if (!isValidDate(input.date)) {
    throw new Error("Enter a valid fixture date.");
  }

  if (!isValidTime(input.startTime)) {
    throw new Error("Enter a valid kick-off time.");
  }

  if (input.arrivalTime !== null && !isValidTime(input.arrivalTime)) {
    throw new Error("Enter a valid arrival time.");
  }

  if (input.arrivalTime !== null && input.arrivalTime > input.startTime) {
    throw new Error("Arrival time cannot be after kick-off.");
  }

  if (input.endTime !== null && !isValidTime(input.endTime)) {
    throw new Error("Enter a valid finish time.");
  }

  if (input.endTime !== null && input.endTime <= input.startTime) {
    throw new Error("Finish time must be after kick-off.");
  }

  if (!isValidTimeZone(input.timeZone)) {
    throw new Error("Select a valid time zone.");
  }
}

// ==========================================
// FIXTURE IDENTIFIERS
// ==========================================

function generateFixtureId(existingFixtures: Fixture[]): string {
  const existingIds = new Set(existingFixtures.map((fixture) => fixture.id));

  for (let attempt = 0; attempt < 100; attempt++) {
    const randomPart = Math.random().toString(36).slice(2, 12).toUpperCase();

    const id = `MVF-${Date.now()}-${randomPart}`;

    if (!existingIds.has(id)) {
      return id;
    }
  }

  throw new Error("Unable to generate a unique fixture identifier.");
}

// ==========================================
// DUPLICATE FIXTURE VALIDATION
// ==========================================

function preventDuplicateFixture(
  input: CreateFixtureInput,
  existingFixtures: Fixture[],
  excludedFixtureId?: string,
): void {
  const duplicate = existingFixtures.some(
    (fixture) =>
      fixture.id !== excludedFixtureId &&
      fixture.teamId === input.teamId &&
      fixture.season === input.season &&
      fixture.date === input.date &&
      fixture.startTime === input.startTime &&
      fixture.opposition.trim().toLowerCase() ===
        input.opposition.trim().toLowerCase() &&
      fixture.status !== "removed" &&
      fixture.status !== "cancelled",
  );

  if (duplicate) {
    throw new Error("This fixture already exists for the selected team.");
  }
}

// ==========================================
// CREATE FIXTURE
// ==========================================

export function createFixture(
  input: CreateFixtureInput,
  createdBy: string,
  existingFixtures: Fixture[],
): Fixture {
  validateFixtureInput(input);

  if (!createdBy.trim()) {
    throw new Error("A fixture must have a registered creator.");
  }

  preventDuplicateFixture(input, existingFixtures);

  const now = new Date().toISOString();

  return {
    id: generateFixtureId(existingFixtures),

    teamId: input.teamId.trim(),
    season: input.season.trim(),

    eventType: "fixture",
    title: `vs ${input.opposition.trim()}`,

    opposition: input.opposition.trim(),
    fixtureType: input.fixtureType,
    location: input.location,

    date: input.date,
    startTime: input.startTime,
    arrivalTime: input.arrivalTime,
    endTime: input.endTime,
    timeZone: input.timeZone,

    venue: input.venue.trim(),
    address: input.address.trim(),
    postcode: input.postcode.trim(),

    pitchInformation: input.pitchInformation.trim(),
    kitRequirements: input.kitRequirements.trim(),
    notes: input.notes.trim(),

    status: "scheduled",
    scheduleVersion: 1,

    createdAt: now,
    createdBy: createdBy.trim(),

    updatedAt: now,
    updatedBy: createdBy.trim(),
  };
}

// ==========================================
// UPDATE FIXTURE
// ==========================================

export function updateFixture(
  fixture: Fixture,
  input: CreateFixtureInput,
  updatedBy: string,
  existingFixtures: Fixture[],
): Fixture {
  validateFixtureInput(input);

  if (!updatedBy.trim()) {
    throw new Error("A registered editor is required.");
  }

  if (fixture.status !== "scheduled" && fixture.status !== "postponed") {
    throw new Error("This fixture can no longer be edited.");
  }

  if (fixture.teamId !== input.teamId || fixture.season !== input.season) {
    throw new Error("A fixture cannot be moved to another team or season.");
  }

  preventDuplicateFixture(input, existingFixtures, fixture.id);

  const scheduleChanged =
    fixture.date !== input.date ||
    fixture.startTime !== input.startTime ||
    fixture.arrivalTime !== input.arrivalTime ||
    fixture.endTime !== input.endTime ||
    fixture.timeZone !== input.timeZone ||
    fixture.location !== input.location ||
    fixture.venue !== input.venue.trim() ||
    fixture.address !== input.address.trim() ||
    fixture.postcode !== input.postcode.trim() ||
    fixture.opposition !== input.opposition.trim() ||
    fixture.pitchInformation !== input.pitchInformation.trim();

  return {
    ...fixture,

    title: `vs ${input.opposition.trim()}`,

    opposition: input.opposition.trim(),
    fixtureType: input.fixtureType,
    location: input.location,

    date: input.date,
    startTime: input.startTime,
    arrivalTime: input.arrivalTime,
    endTime: input.endTime,
    timeZone: input.timeZone,

    venue: input.venue.trim(),
    address: input.address.trim(),
    postcode: input.postcode.trim(),

    pitchInformation: input.pitchInformation.trim(),
    kitRequirements: input.kitRequirements.trim(),
    notes: input.notes.trim(),

    scheduleVersion: scheduleChanged
      ? fixture.scheduleVersion + 1
      : fixture.scheduleVersion,

    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy.trim(),
  };
}

// ==========================================
// FIXTURE STATUS MANAGEMENT
// ==========================================

export function updateFixtureStatus(
  fixture: Fixture,
  status: CalendarEventStatus,
  updatedBy: string,
): Fixture {
  if (!updatedBy.trim()) {
    throw new Error("A registered editor is required.");
  }

  const allowedTransitions: Record<CalendarEventStatus, CalendarEventStatus[]> =
    {
      scheduled: ["postponed", "cancelled", "completed", "removed"],

      postponed: ["scheduled", "cancelled", "removed"],

      cancelled: ["removed"],

      completed: [],

      removed: [],
    };

  if (!allowedTransitions[fixture.status].includes(status)) {
    throw new Error("This fixture status change is not permitted.");
  }

  return {
    ...fixture,

    status,

    scheduleVersion:
      status === "postponed" || status === "scheduled"
        ? fixture.scheduleVersion + 1
        : fixture.scheduleVersion,

    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy.trim(),
  };
}

// ==========================================
// FIND FIXTURE
// ==========================================

export function findFixtureById(
  fixtureId: string,
  fixtures: Fixture[],
): Fixture | null {
  return fixtures.find((fixture) => fixture.id === fixtureId) ?? null;
}

// ==========================================
// GET TEAM FIXTURES
// ==========================================

export function getTeamFixtures(
  teamId: string,
  season: string,
  fixtures: Fixture[],
): Fixture[] {
  return fixtures
    .filter(
      (fixture) =>
        fixture.teamId === teamId &&
        fixture.season === season &&
        fixture.status !== "removed",
    )
    .sort((first, second) =>
      `${first.date}T${first.startTime}`.localeCompare(
        `${second.date}T${second.startTime}`,
      ),
    );
}
