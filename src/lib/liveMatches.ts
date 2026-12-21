import type {
  CreateLiveMatchInput,
  Fixture,
  FixtureAvailabilityPlayer,
  LiveMatch,
  MatchFormat,
  MatchScore,
  MatchSquadPlayer,
  Team,
} from "../types";

// ==========================================
// MATCH FORMAT VALIDATION
// ==========================================

export function validateMatchFormat(format: MatchFormat): MatchFormat {
  if (
    !Number.isInteger(format.numberOfPeriods) ||
    format.numberOfPeriods < 1 ||
    format.numberOfPeriods > 4
  ) {
    throw new Error("Select between one and four match periods.");
  }

  if (
    !Number.isInteger(format.minutesPerPeriod) ||
    format.minutesPerPeriod < 1 ||
    format.minutesPerPeriod > 90
  ) {
    throw new Error("Each period must last between 1 and 90 minutes.");
  }

  if (typeof format.rollingSubstitutions !== "boolean") {
    throw new Error("Select a valid substitution format.");
  }

  return { ...format };
}

// ==========================================
// CREATE LIVE MATCH
// ==========================================

export function createLiveMatch(
  input: CreateLiveMatchInput,
  fixture: Fixture,
  team: Team,
  userId: string,
  existingMatches: LiveMatch[],
): LiveMatch {
  if (!userId.trim()) {
    throw new Error("An authorised user is required.");
  }

  if (input.fixtureId !== fixture.id) {
    throw new Error("The selected fixture is invalid.");
  }

  if (
    team.status !== "active" ||
    fixture.teamId !== team.id ||
    fixture.season !== team.season
  ) {
    throw new Error("This fixture does not belong to the active team.");
  }

  if (fixture.status !== "scheduled") {
    throw new Error("Only scheduled fixtures can start live reporting.");
  }

  if (existingMatches.some((match) => match.fixtureId === fixture.id)) {
    throw new Error("Live reporting already exists for this fixture.");
  }

  const format = validateMatchFormat(input.format);
  const now = new Date().toISOString();

  return {
    id: `MVLM-${fixture.id}`,

    fixtureId: fixture.id,
    teamId: fixture.teamId,
    season: fixture.season,

    teamName: team.name,
    opposition: fixture.opposition,
    fixtureDate: fixture.date,
    fixtureType: fixture.fixtureType,
    location: fixture.location,

    fixtureScheduleVersion: fixture.scheduleVersion,

    status: "preparing",

    format,

    clock: {
      status: "not_started",
      currentPeriod: 1,
      elapsedSeconds: 0,
      runningSince: null,
    },

    squad: [],
    events: [],

    votingSession: null,

    startedAt: null,
    completedAt: null,

    createdAt: now,
    createdBy: userId,

    updatedAt: now,
    updatedBy: userId,
  };
}

// ==========================================
// MATCH UPDATE HELPER
// ==========================================

function updateMatchRecord(
  match: LiveMatch,
  changes: Partial<LiveMatch>,
  userId: string,
): LiveMatch {
  if (!userId.trim()) {
    throw new Error("An authorised user is required.");
  }

  return {
    ...match,
    ...changes,
    updatedAt: new Date().toISOString(),
    updatedBy: userId,
  };
}

// ==========================================
// UPDATE MATCH FORMAT
// ==========================================

export function updateMatchFormat(
  match: LiveMatch,
  format: MatchFormat,
  userId: string,
): LiveMatch {
  if (match.status !== "preparing") {
    throw new Error("Match format cannot change after kick-off.");
  }

  return updateMatchRecord(
    match,
    {
      format: validateMatchFormat(format),
    },
    userId,
  );
}

// ==========================================
// MATCHDAY SQUAD SELECTION
// ==========================================

export function updateMatchSquad(
  match: LiveMatch,
  selectedMembershipIds: string[],
  startingMembershipIds: string[],
  availablePlayers: FixtureAvailabilityPlayer[],
  userId: string,
): LiveMatch {
  if (match.status === "completed" || match.status === "abandoned") {
    throw new Error("This matchday squad is closed.");
  }

  const selectedIds = new Set(selectedMembershipIds);
  const startingIds = new Set(startingMembershipIds);

  if (startingMembershipIds.some((id) => !selectedIds.has(id))) {
    throw new Error("Starting players must belong to the matchday squad.");
  }

  if (match.status !== "preparing") {
    const existingStartingIds = match.squad
      .filter((player) => player.isStartingPlayer)
      .map((player) => player.membershipId);

    if (
      existingStartingIds.length !== startingIds.size ||
      existingStartingIds.some((id) => !startingIds.has(id))
    ) {
      throw new Error("Starting players cannot change after kick-off.");
    }
  }

  // Players with recorded match events cannot
  // be removed until those events are corrected.

  for (const event of match.events) {
    if (event.status !== "active") {
      continue;
    }

    const referencedIds = [
      event.playerMembershipId,
      event.assistMembershipId,
      event.replacementMembershipId,
    ];

    for (const id of referencedIds) {
      if (id && !selectedIds.has(id)) {
        throw new Error(
          "A player with recorded match events cannot be removed.",
        );
      }
    }
  }

  // Preserve voting eligibility once voting
  // has opened or votes have been recorded.

  if (
    match.votingSession &&
    (match.votingSession.status !== "waiting" ||
      match.votingSession.votes.length > 0)
  ) {
    const eligibleIds = match.votingSession.eligibleMembershipIds;

    if (eligibleIds.some((id) => !selectedIds.has(id))) {
      throw new Error("A voting candidate cannot be removed from the squad.");
    }
  }

  const now = new Date().toISOString();

  const squad: MatchSquadPlayer[] = [];

  for (const membershipId of selectedIds) {
    const existingPlayer = match.squad.find(
      (player) => player.membershipId === membershipId,
    );

    if (existingPlayer) {
      squad.push({
        ...existingPlayer,
        isStartingPlayer: startingIds.has(membershipId),
      });

      continue;
    }

    const entry = availablePlayers.find(
      (item) =>
        item.player.membershipId === membershipId &&
        item.player.teamId === match.teamId &&
        item.player.season === match.season &&
        item.player.status === "active",
    );

    if (!entry) {
      throw new Error(
        "A selected player is not an active member of this team.",
      );
    }

    const player = entry.player;

    // Availability is informational only.
    // Available, unavailable, unsure and
    // awaiting-response players can be selected.

    squad.push({
      playerId: player.id,
      membershipId: player.membershipId,

      firstName: player.firstName,
      lastName: player.lastName,

      shirtNumber: player.shirtNumber,
      preferredPosition: player.preferredPosition,

      availabilityAtSelection: entry.status,

      isStartingPlayer: startingIds.has(membershipId),

      selectedAt: now,
      selectedBy: userId,
    });
  }

  if (match.status !== "preparing" && squad.length === 0) {
    throw new Error("The matchday squad cannot be empty.");
  }

  const playerIds = new Set(squad.map((player) => player.playerId));

  if (playerIds.size !== squad.length) {
    throw new Error("A player cannot appear twice in the matchday squad.");
  }

  return updateMatchRecord(match, { squad }, userId);
}

// ==========================================
// MATCH CLOCK
// ==========================================

export function getMatchElapsedSeconds(
  match: LiveMatch,
  now: number = Date.now(),
): number {
  const clock = match.clock;

  if (clock.status !== "running" || !clock.runningSince) {
    return clock.elapsedSeconds;
  }

  const runningSince = Date.parse(clock.runningSince);

  if (!Number.isFinite(runningSince)) {
    return clock.elapsedSeconds;
  }

  const additionalSeconds = Math.max(
    0,
    Math.floor((now - runningSince) / 1000),
  );

  return clock.elapsedSeconds + additionalSeconds;
}

export function getTotalMatchElapsedSeconds(
  match: LiveMatch,
  now: number = Date.now(),
): number {
  const previousPeriods =
    (match.clock.currentPeriod - 1) * match.format.minutesPerPeriod * 60;

  return previousPeriods + getMatchElapsedSeconds(match, now);
}

export function formatMatchClock(elapsedSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(elapsedSeconds));

  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return (
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0")
  );
}

// ==========================================
// START MATCH
// ==========================================

export function startLiveMatch(
  match: LiveMatch,
  fixture: Fixture,
  userId: string,
): LiveMatch {
  if (match.status !== "preparing") {
    throw new Error("This match has already started.");
  }

  if (
    fixture.id !== match.fixtureId ||
    fixture.teamId !== match.teamId ||
    fixture.season !== match.season ||
    fixture.status !== "scheduled"
  ) {
    throw new Error("The original fixture is no longer available.");
  }

  if (fixture.scheduleVersion !== match.fixtureScheduleVersion) {
    throw new Error(
      "The fixture schedule has changed since match preparation.",
    );
  }

  if (match.squad.length === 0) {
    throw new Error("Select your matchday squad before starting.");
  }

  const now = new Date().toISOString();

  return updateMatchRecord(
    match,
    {
      status: "in_progress",
      startedAt: now,

      clock: {
        status: "running",
        currentPeriod: 1,
        elapsedSeconds: 0,
        runningSince: now,
      },
    },
    userId,
  );
}

// ==========================================
// PAUSE AND RESUME CLOCK
// ==========================================

export function pauseMatchClock(match: LiveMatch, userId: string): LiveMatch {
  if (match.status !== "in_progress" || match.clock.status !== "running") {
    throw new Error("The match clock is not running.");
  }

  return updateMatchRecord(
    match,
    {
      clock: {
        ...match.clock,
        status: "paused",
        elapsedSeconds: getMatchElapsedSeconds(match),
        runningSince: null,
      },
    },
    userId,
  );
}

export function adjustMatchClock(match: LiveMatch, elapsedSeconds: number, userId: string): LiveMatch {
  if (match.status !== "in_progress" || match.clock.status !== "paused") {
    throw new Error("Pause the match before adjusting its clock.");
  }
  if (!Number.isSafeInteger(elapsedSeconds) || elapsedSeconds < 0) {
    throw new Error("Enter a valid non-negative match time.");
  }
  return updateMatchRecord(match, {
    clock: { ...match.clock, elapsedSeconds, runningSince: null },
  }, userId);
}

export function resumeMatchClock(match: LiveMatch, userId: string): LiveMatch {
  if (match.status !== "in_progress" || match.clock.status !== "paused") {
    throw new Error("The match clock is not paused.");
  }

  return updateMatchRecord(
    match,
    {
      clock: {
        ...match.clock,
        status: "running",
        runningSince: new Date().toISOString(),
      },
    },
    userId,
  );
}

// ==========================================
// END PERIOD
// ==========================================

export function endMatchPeriod(match: LiveMatch, userId: string): LiveMatch {
  if (match.status !== "in_progress") {
    throw new Error("There is no active match period.");
  }

  if (match.clock.currentPeriod >= match.format.numberOfPeriods) {
    throw new Error("This is the final period. Use End Match instead.");
  }

  return updateMatchRecord(
    match,
    {
      status: "interval",

      clock: {
        ...match.clock,
        status: "paused",
        elapsedSeconds: getMatchElapsedSeconds(match),
        runningSince: null,
      },
    },
    userId,
  );
}

// ==========================================
// START NEXT PERIOD
// ==========================================

export function startNextMatchPeriod(
  match: LiveMatch,
  userId: string,
): LiveMatch {
  if (match.status !== "interval") {
    throw new Error("The match is not at an interval.");
  }

  if (match.clock.currentPeriod >= match.format.numberOfPeriods) {
    throw new Error("All match periods have been played.");
  }

  return updateMatchRecord(
    match,
    {
      status: "in_progress",

      clock: {
        status: "running",
        currentPeriod: match.clock.currentPeriod + 1,
        elapsedSeconds: 0,
        runningSince: new Date().toISOString(),
      },
    },
    userId,
  );
}

// ==========================================
// COMPLETE MATCH
// ==========================================

export function completeLiveMatch(match: LiveMatch, userId: string): LiveMatch {
  if (match.votingSession?.status !== "open") throw new Error("Open voting before ending the match.");
  if (match.status !== "in_progress") {
    throw new Error("The match is not in progress.");
  }

  if (match.clock.currentPeriod !== match.format.numberOfPeriods) {
    throw new Error("Complete the remaining periods before ending the match.");
  }

  return updateMatchRecord(
    match,
    {
      status: "completed",
      completedAt: new Date().toISOString(),

      clock: {
        ...match.clock,
        status: "finished",
        elapsedSeconds: getMatchElapsedSeconds(match),
        runningSince: null,
      },
    },
    userId,
  );
}

// ==========================================
// ABANDON MATCH
// ==========================================

export function abandonLiveMatch(match: LiveMatch, userId: string): LiveMatch {
  if (match.status !== "in_progress" && match.status !== "interval") {
    throw new Error("Only a started match can be abandoned.");
  }

  const now = new Date().toISOString();

  const votingSession =
    match.votingSession &&
    (match.votingSession.status === "open" ||
      match.votingSession.status === "waiting")
      ? {
          ...match.votingSession,
          status: "cancelled" as const,
          closedAt: now,
          closedBy: userId,
        }
      : match.votingSession;

  return updateMatchRecord(
    match,
    {
      status: "abandoned",

      clock: {
        ...match.clock,
        status: "finished",
        elapsedSeconds: getMatchElapsedSeconds(match),
        runningSince: null,
      },

      votingSession,
    },
    userId,
  );
}

// ==========================================
// CALCULATE MATCH SCORE
// ==========================================

export function getMatchScore(match: LiveMatch): MatchScore {
  let teamGoals = 0;
  let oppositionGoals = 0;

  for (const event of match.events) {
    if (event.status !== "active") {
      continue;
    }

    switch (event.eventType) {
      case "goal":
      case "penalty_scored":
      case "opposition_own_goal":
        teamGoals += 1;
        break;

      case "opposition_penalty_scored":
      case "opposition_goal":
      case "own_goal":
        oppositionGoals += 1;
        break;
    }
  }

  return {
    teamGoals,
    oppositionGoals,
  };
}

// ==========================================
// FIND EXISTING MATCH
// ==========================================

export function findLiveMatchByFixture(
  fixtureId: string,
  matches: LiveMatch[],
): LiveMatch | null {
  return matches.find((match) => match.fixtureId === fixtureId) ?? null;
}
