import type {
  AvailabilityStatus,
  FixtureAvailabilitySummary,
  TeamEvent,
  TeamEventAvailability,
  TeamPlayer,
  UpdateTeamEventAvailabilityInput,
} from "../types";

// ==========================================
// EVENT AVAILABILITY PLAYER
// ==========================================

export interface TeamEventAvailabilityPlayer {
  player: TeamPlayer;
  status: AvailabilityStatus;
  response: TeamEventAvailability | null;
  requiresReconfirmation: boolean;
}

// ==========================================
// CHECK WHETHER RESPONSES ARE OPEN
// ==========================================

export function isEventAvailabilityOpen(event: TeamEvent): boolean {
  return event.requiresAvailability && event.status === "scheduled";
}

// ==========================================
// ELIGIBLE TEAM PLAYERS
// ==========================================

export function getEligibleEventPlayers(
  event: TeamEvent,
  players: TeamPlayer[],
): TeamPlayer[] {
  return players.filter(
    (player) =>
      player.teamId === event.teamId &&
      player.season === event.season &&
      player.status === "active",
  );
}

// ==========================================
// FIND EXISTING RESPONSE
// ==========================================

export function findEventAvailability(
  eventId: string,
  membershipId: string,
  responses: TeamEventAvailability[],
): TeamEventAvailability | null {
  return (
    responses.find(
      (response) =>
        response.eventId === eventId && response.membershipId === membershipId,
    ) ?? null
  );
}

// ==========================================
// VALIDATE AVAILABILITY RESPONSE
// ==========================================

export function validateEventAvailabilityInput(
  event: TeamEvent,
  player: TeamPlayer,
  input: UpdateTeamEventAvailabilityInput,
): void {
  if (input.eventId !== event.id) {
    throw new Error("The response does not belong to this event.");
  }

  if (!event.requiresAvailability) {
    throw new Error("Player availability is not required for this event.");
  }

  if (!isEventAvailabilityOpen(event)) {
    throw new Error("Availability responses are closed for this event.");
  }

  if (player.membershipId !== input.membershipId) {
    throw new Error("The selected player membership is invalid.");
  }

  if (player.teamId !== event.teamId || player.season !== event.season) {
    throw new Error(
      "This player does not belong to the event's team and season.",
    );
  }

  if (player.status !== "active") {
    throw new Error("Only active team players can respond.");
  }

  if (!["available", "unavailable", "unsure"].includes(input.response)) {
    throw new Error("Select a valid availability response.");
  }

  if (input.scheduleVersion !== event.scheduleVersion) {
    throw new Error(
      "The event details have changed. Review the updated event before responding.",
    );
  }

  if (input.notes.trim().length > 500) {
    throw new Error("Availability notes cannot exceed 500 characters.");
  }
}

// ==========================================
// CREATE OR UPDATE RESPONSE
// ==========================================

export function saveEventAvailability(
  event: TeamEvent,
  player: TeamPlayer,
  input: UpdateTeamEventAvailabilityInput,
  accountId: string,
  responses: TeamEventAvailability[],
): TeamEventAvailability {
  validateEventAvailabilityInput(event, player, input);

  if (!accountId.trim()) {
    throw new Error("An active player account is required.");
  }

  const existing = findEventAvailability(
    event.id,
    player.membershipId,
    responses,
  );

  const playerId = player.id;

  if (existing && existing.playerId !== playerId) {
    throw new Error("The existing response belongs to a different player.");
  }

  return {
    id: existing?.id ?? `MVEA-${event.id}-${player.membershipId}`,

    eventId: event.id,

    playerId,

    membershipId: player.membershipId,

    response: input.response,

    notes: input.notes.trim(),

    scheduleVersion: event.scheduleVersion,

    respondedByAccountId: accountId,

    respondedAt: new Date().toISOString(),
  };
}

// ==========================================
// GET INDIVIDUAL PLAYER AVAILABILITY
// ==========================================

export function getEventAvailabilityPlayers(
  event: TeamEvent,
  players: TeamPlayer[],
  responses: TeamEventAvailability[],
): TeamEventAvailabilityPlayer[] {
  if (!event.requiresAvailability) {
    return [];
  }

  const eligiblePlayers = getEligibleEventPlayers(event, players);

  return eligiblePlayers.map((player) => {
    const existing = findEventAvailability(
      event.id,
      player.membershipId,
      responses,
    );

    const response = existing?.playerId === player.id ? existing : null;

    const requiresReconfirmation =
      response !== null && response.scheduleVersion !== event.scheduleVersion;

    const status: AvailabilityStatus =
      !response || requiresReconfirmation
        ? "awaiting_response"
        : response.response;

    return {
      player,
      status,
      response,
      requiresReconfirmation,
    };
  });
}

// ==========================================
// GET EVENT AVAILABILITY SUMMARY
// ==========================================

export function getEventAvailabilitySummary(
  event: TeamEvent,
  players: TeamPlayer[],
  responses: TeamEventAvailability[],
): FixtureAvailabilitySummary {
  const availability = getEventAvailabilityPlayers(event, players, responses);

  return {
    totalPlayers: availability.length,

    available: availability.filter((item) => item.status === "available")
      .length,

    unavailable: availability.filter((item) => item.status === "unavailable")
      .length,

    unsure: availability.filter((item) => item.status === "unsure").length,

    awaitingResponse: availability.filter(
      (item) => item.status === "awaiting_response",
    ).length,
  };
}
