import type {
  AvailabilityResponse,
  Fixture,
  FixtureAvailability,
  FixtureAvailabilityPlayer,
  FixtureAvailabilitySummary,
  TeamPlayer,
  UpdateFixtureAvailabilityInput,
} from "../types";

// ==========================================
// AVAILABILITY VALIDATION
// ==========================================

const validResponses: AvailabilityResponse[] = [
  "available",
  "unavailable",
  "unsure",
];

export function isFixtureAvailabilityOpen(fixture: Fixture): boolean {
  return fixture.status === "scheduled";
}

export function validateAvailabilityInput(
  input: UpdateFixtureAvailabilityInput,
  fixture: Fixture,
  player: TeamPlayer,
): void {
  if (input.fixtureId !== fixture.id) {
    throw new Error("The selected fixture is invalid.");
  }

  if (!isFixtureAvailabilityOpen(fixture)) {
    throw new Error("Availability is closed for this fixture.");
  }

  if (input.membershipId !== player.membershipId) {
    throw new Error("The selected player membership is invalid.");
  }

  if (player.teamId !== fixture.teamId || player.season !== fixture.season) {
    throw new Error(
      "This player does not belong to the fixture team and season.",
    );
  }

  if (player.status !== "active") {
    throw new Error("Only active team players can submit availability.");
  }

  if (!validResponses.includes(input.response)) {
    throw new Error("Select a valid availability response.");
  }

  if (input.scheduleVersion !== fixture.scheduleVersion) {
    throw new Error(
      "The fixture details have changed. Review the updated fixture before responding.",
    );
  }

  if (input.notes.trim().length > 500) {
    throw new Error("Availability notes cannot exceed 500 characters.");
  }
}

// ==========================================
// FIND PLAYER AVAILABILITY
// ==========================================

export function findFixtureAvailability(
  fixtureId: string,
  membershipId: string,
  responses: FixtureAvailability[],
): FixtureAvailability | null {
  return (
    responses.find(
      (response) =>
        response.fixtureId === fixtureId &&
        response.membershipId === membershipId,
    ) ?? null
  );
}

// ==========================================
// CREATE OR UPDATE AVAILABILITY
// ==========================================

// Account ownership must be verified by
// the FixtureContext before calling this function.

export function saveFixtureAvailability(
  input: UpdateFixtureAvailabilityInput,
  fixture: Fixture,
  player: TeamPlayer,
  accountId: string,
  responses: FixtureAvailability[],
): FixtureAvailability {
  validateAvailabilityInput(input, fixture, player);

  if (!accountId.trim()) {
    throw new Error("An authorised player account is required.");
  }

  const existingResponse = findFixtureAvailability(
    fixture.id,
    player.membershipId,
    responses,
  );

  if (existingResponse && existingResponse.playerId !== player.id) {
    throw new Error("The existing availability record is invalid.");
  }

  return {
    id: existingResponse?.id ?? `MVA-${fixture.id}-${player.membershipId}`,

    fixtureId: fixture.id,
    playerId: player.id,
    membershipId: player.membershipId,

    response: input.response,
    notes: input.notes.trim(),

    scheduleVersion: fixture.scheduleVersion,

    respondedByAccountId: accountId.trim(),
    respondedAt: new Date().toISOString(),
  };
}

// ==========================================
// GET ELIGIBLE FIXTURE PLAYERS
// ==========================================

export function getEligibleFixturePlayers(
  fixture: Fixture,
  players: TeamPlayer[],
): TeamPlayer[] {
  return players.filter(
    (player) =>
      player.teamId === fixture.teamId &&
      player.season === fixture.season &&
      player.status === "active",
  );
}

// ==========================================
// GET FIXTURE AVAILABILITY LIST
// ==========================================

export function getFixtureAvailabilityPlayers(
  fixture: Fixture,
  players: TeamPlayer[],
  responses: FixtureAvailability[],
): FixtureAvailabilityPlayer[] {
  const eligiblePlayers = getEligibleFixturePlayers(fixture, players);

  return eligiblePlayers.map((player) => {
    const response = findFixtureAvailability(
      fixture.id,
      player.membershipId,
      responses,
    );

    const validResponse =
      response && response.playerId === player.id ? response : null;

    const requiresReconfirmation =
      validResponse !== null &&
      validResponse.scheduleVersion !== fixture.scheduleVersion;

    return {
      player,

      status:
        validResponse && !requiresReconfirmation
          ? validResponse.response
          : "awaiting_response",

      response: validResponse,

      requiresReconfirmation,
    };
  });
}

// ==========================================
// GET FIXTURE AVAILABILITY SUMMARY
// ==========================================

export function getFixtureAvailabilitySummary(
  fixture: Fixture,
  players: TeamPlayer[],
  responses: FixtureAvailability[],
): FixtureAvailabilitySummary {
  const availabilityPlayers = getFixtureAvailabilityPlayers(
    fixture,
    players,
    responses,
  );

  const summary: FixtureAvailabilitySummary = {
    totalPlayers: availabilityPlayers.length,

    available: 0,
    unavailable: 0,
    unsure: 0,
    awaitingResponse: 0,
  };

  for (const item of availabilityPlayers) {
    switch (item.status) {
      case "available":
        summary.available++;
        break;

      case "unavailable":
        summary.unavailable++;
        break;

      case "unsure":
        summary.unsure++;
        break;

      case "awaiting_response":
        summary.awaitingResponse++;
        break;
    }
  }

  return summary;
}
