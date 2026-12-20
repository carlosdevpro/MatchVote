import type {
  CreateVenueInput,
  Team,
  TeamVenueSettings,
  Venue,
} from "../types";

export function validateVenueInput(
  input: CreateVenueInput,
): CreateVenueInput {
  const result = {
    name: input.name.trim(),
    address: input.address.trim(),
    postcode: input.postcode.trim().toUpperCase(),
    pitchInformation: input.pitchInformation.trim(),
    accessInstructions: input.accessInstructions.trim(),
  };

  if (!result.name) {
    throw new Error("Please enter a venue name.");
  }

  if (!result.address) {
    throw new Error("Please enter the venue address.");
  }

  if (!result.postcode) {
    throw new Error("Please enter the venue postcode.");
  }

  if (result.name.length > 100) {
    throw new Error("Venue name cannot exceed 100 characters.");
  }

  if (result.address.length > 300) {
    throw new Error("Venue address cannot exceed 300 characters.");
  }

  if (result.postcode.length > 20) {
    throw new Error("Postcode cannot exceed 20 characters.");
  }

  if (
    result.pitchInformation.length > 500 ||
    result.accessInstructions.length > 1000
  ) {
    throw new Error("Venue information is too long.");
  }

  return result;
}

export function createVenue(
  input: CreateVenueInput,
  clubId: string | null,
  teamId: string | null,
  userId: string,
  existingVenues: Venue[],
): Venue {
  const details = validateVenueInput(input);

  if (Boolean(clubId) === Boolean(teamId)) {
    throw new Error("A venue must have exactly one owner.");
  }

  if (!userId.trim()) {
    throw new Error("A venue creator is required.");
  }

  const duplicate = existingVenues.some(
    (venue) =>
      venue.status === "active" &&
      venue.clubId === clubId &&
      venue.teamId === teamId &&
      venue.name.toLowerCase() === details.name.toLowerCase() &&
      venue.address.toLowerCase() === details.address.toLowerCase() &&
      venue.postcode === details.postcode,
  );

  if (duplicate) {
    throw new Error("This venue already exists.");
  }

  const timestamp = new Date().toISOString();

  for (let attempt = 0; attempt < 100; attempt++) {
    const id =
      `MVV-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    if (!existingVenues.some((venue) => venue.id === id)) {
      return {
        ...details,
        id,
        clubId,
        teamId,
        status: "active",
        createdAt: timestamp,
        createdBy: userId.trim(),
        updatedAt: timestamp,
      };
    }
  }

  throw new Error("Unable to generate a unique venue reference.");
}

export function getAvailableTeamVenues(
  team: Team,
  venues: Venue[],
): Venue[] {
  return venues.filter(
    (venue) =>
      venue.status === "active" &&
      (team.clubId !== null
        ? venue.clubId === team.clubId
        : venue.teamId === team.id),
  );
}

export function getTeamHomeVenues(
  team: Team,
  venues: Venue[],
  settings: TeamVenueSettings | undefined,
): Venue[] {
  if (!settings || settings.teamId !== team.id) {
    return [];
  }

  return getAvailableTeamVenues(team, venues).filter(
    (venue) => settings.homeVenueIds.includes(venue.id),
  );
}

export function getDefaultTeamVenue(
  team: Team,
  venues: Venue[],
  settings: TeamVenueSettings | undefined,
): Venue | null {
  return (
    getTeamHomeVenues(team, venues, settings).find(
      (venue) => venue.id === settings?.defaultVenueId,
    ) ?? null
  );
}

export function validateTeamVenueSettings(
  team: Team,
  venues: Venue[],
  homeVenueIds: string[],
  defaultVenueId: string | null,
): TeamVenueSettings {
  if (team.status !== "active") {
    throw new Error("Restore this team before changing its venues.");
  }

  const availableIds = new Set(
    getAvailableTeamVenues(team, venues).map(
      (venue) => venue.id,
    ),
  );

  const uniqueIds = [...new Set(homeVenueIds)];

  if (uniqueIds.some((id) => !availableIds.has(id))) {
    throw new Error("A selected venue is unavailable to this team.");
  }

  if (
    defaultVenueId !== null &&
    !uniqueIds.includes(defaultVenueId)
  ) {
    throw new Error("The default venue must be a selected home venue.");
  }

  return {
    teamId: team.id,
    homeVenueIds: uniqueIds,
    defaultVenueId,
  };
}
