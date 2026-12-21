import type {
  CreateMatchEventInput,
  LiveMatch,
  MatchEvent,
  MatchEventType,
} from "../types";

import { getMatchElapsedSeconds } from "./liveMatches";

// ==========================================
// SUPPORTED MATCH EVENTS
// ==========================================

const supportedEventTypes: MatchEventType[] = [
  "goal",
  "opposition_goal",
  "opposition_penalty_scored",
  "opposition_penalty_missed",
  "penalty_scored",
  "penalty_missed",
  "own_goal",
  "opposition_own_goal",
  "yellow_card",
  "second_yellow_card",
  "red_card",
  "opposition_yellow_card",
  "opposition_second_yellow_card",
  "opposition_red_card",
  "substitution",
  "injury",
  "note",
];

const playerRequiredEvents: MatchEventType[] = [
  "goal",
  "penalty_scored",
  "penalty_missed",
  "own_goal",
  "yellow_card",
  "second_yellow_card",
  "red_card",
  "substitution",
  "injury",
];

// ==========================================
// VALIDATE MATCHDAY SQUAD PLAYER
// ==========================================

function validateSquadPlayer(match: LiveMatch, membershipId: string): void {
  const player = match.squad.find((item) => item.membershipId === membershipId);

  if (!player) {
    throw new Error("This player is not in the selected matchday squad.");
  }
}

// ==========================================
// VALIDATE MATCH EVENT
// ==========================================

export function validateMatchEvent(
  match: LiveMatch,
  input: CreateMatchEventInput,
): CreateMatchEventInput {
  if (
    match.status !== "in_progress" &&
    match.status !== "interval" &&
    match.status !== "completed"
  ) {
    throw new Error("Match events cannot be recorded for this match.");
  }

  if (!supportedEventTypes.includes(input.eventType)) {
    throw new Error("Select a valid match event.");
  }

  if (
    !Number.isInteger(input.period) ||
    input.period < 1 ||
    input.period > match.clock.currentPeriod
  ) {
    throw new Error("Select a valid match period.");
  }

  if (!Number.isInteger(input.elapsedSeconds) || input.elapsedSeconds < 0) {
    throw new Error("Enter a valid match time.");
  }

  if (
    input.period === match.clock.currentPeriod &&
    input.elapsedSeconds > getMatchElapsedSeconds(match)
  ) {
    throw new Error("An event cannot be recorded in the future.");
  }

  const playerMembershipId = input.playerMembershipId || null;

  const assistMembershipId = input.assistMembershipId || null;

  const replacementMembershipId = input.replacementMembershipId || null;

  const notes = input.notes.trim();

  // Events involving our players require
  // a selected matchday squad member.

  if (playerRequiredEvents.includes(input.eventType) && !playerMembershipId) {
    throw new Error("Select a player.");
  }

  if (!playerRequiredEvents.includes(input.eventType) && playerMembershipId) {
    throw new Error("This event does not require a player.");
  }

  if (playerMembershipId) {
    validateSquadPlayer(match, playerMembershipId);
  }

  // Assists are optional for normal goals.

  if (assistMembershipId) {
    if (input.eventType !== "goal") {
      throw new Error("An assist can only be recorded for a normal goal.");
    }

    validateSquadPlayer(match, assistMembershipId);

    if (assistMembershipId === playerMembershipId) {
      throw new Error("The goal scorer cannot assist their own goal.");
    }
  }

  // Substitutions require two different
  // selected matchday squad players.

  if (input.eventType === "substitution") {
    if (!replacementMembershipId) {
      throw new Error("Select the player entering the pitch.");
    }

    validateSquadPlayer(match, replacementMembershipId);

    if (replacementMembershipId === playerMembershipId) {
      throw new Error("Select two different players for a substitution.");
    }
  } else if (replacementMembershipId) {
    throw new Error("A replacement player is only used for substitutions.");
  }

  if (input.eventType === "note" && !notes) {
    throw new Error("Enter a match note.");
  }

  if (notes.length > 1000) {
    throw new Error("Match notes cannot exceed 1000 characters.");
  }

  return {
    eventType: input.eventType,
    period: input.period,
    elapsedSeconds: input.elapsedSeconds,
    playerMembershipId,
    assistMembershipId,
    replacementMembershipId,
    notes,
  };
}

// ==========================================
// GENERATE MATCH EVENT ID
// ==========================================

function generateMatchEventId(match: LiveMatch): string {
  let id: string;

  do {
    id =
      "MVME-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 10);
  } while (match.events.some((event) => event.id === id));

  return id;
}

// ==========================================
// RECORD MATCH EVENT
// ==========================================

// Reclassify active yellow cards chronologically after every correction.
function normaliseCards(events: MatchEvent[], userId: string): MatchEvent[] {
  const counts = new Map<string, number>();
  const dismissed = new Set<string>();
  const changes = new Map<string, MatchEvent>();
  const ordered = events.filter(e => e.status === "active").sort((a,b) => a.period-b.period || a.elapsedSeconds-b.elapsedSeconds || a.createdAt.localeCompare(b.createdAt));
  let oppositionYellows = 0;
  for (const e of ordered) {
    if (e.eventType === "opposition_yellow_card") oppositionYellows++;
    if (e.eventType === "opposition_second_yellow_card") {
      if (oppositionYellows === 0) throw new Error("Record an opposition yellow card before a second yellow. Correct the dismissal first.");
      oppositionYellows--;
    }
    const id = e.playerMembershipId;
    if (!id || !["yellow_card", "second_yellow_card", "red_card"].includes(e.eventType)) continue;
    if (dismissed.has(id)) throw new Error("A dismissed player cannot receive another card. Correct the later card first.");
    if (e.eventType === "red_card") { dismissed.add(id); continue; }
    const count = (counts.get(id) ?? 0) + 1;
    counts.set(id, count);
    const eventType: MatchEventType = count === 2 ? "second_yellow_card" : "yellow_card";
    if (count === 2) dismissed.add(id);
    if (e.eventType !== eventType) changes.set(e.id, {...e, eventType, updatedAt: new Date().toISOString(), updatedBy: userId});
  }
  return events.map(e => changes.get(e.id) ?? e);
}

export function addMatchEvent(
  match: LiveMatch,
  input: CreateMatchEventInput,
  userId: string,
): LiveMatch {
  if (!userId.trim()) {
    throw new Error("An authorised user is required.");
  }

  if (match.status !== "in_progress" && match.status !== "interval") {
    throw new Error("New events can only be added to a started match.");
  }

  const validatedInput = validateMatchEvent(match, input);

  const now = new Date().toISOString();

  const event: MatchEvent = {
    ...validatedInput,

    id: generateMatchEventId(match),
    matchId: match.id,

    status: "active",

    createdAt: now,
    createdBy: userId,

    updatedAt: now,
    updatedBy: userId,

    voidedAt: null,
    voidedBy: null,
  };

  return {
    ...match,
    events: normaliseCards([...match.events, event], userId),
    updatedAt: now,
    updatedBy: userId,
  };
}

// ==========================================
// EDIT EXISTING MATCH EVENT
// ==========================================

export function updateMatchEvent(
  match: LiveMatch,
  eventId: string,
  input: CreateMatchEventInput,
  userId: string,
): LiveMatch {
  if (!userId.trim()) {
    throw new Error("An authorised user is required.");
  }

  const existingEvent = match.events.find(
    (event) =>
      event.id === eventId &&
      event.matchId === match.id &&
      event.status === "active",
  );

  if (!existingEvent) {
    throw new Error("The selected match event could not be found.");
  }

  const validatedInput = validateMatchEvent(match, input);

  const now = new Date().toISOString();

  const updatedEvent: MatchEvent = {
    ...existingEvent,
    ...validatedInput,
    updatedAt: now,
    updatedBy: userId,
  };

  return {
    ...match,

    events: normaliseCards(match.events.map((event) =>
      event.id === eventId ? updatedEvent : event,
    ), userId),

    updatedAt: now,
    updatedBy: userId,
  };
}

// ==========================================
// VOID MATCH EVENT
// ==========================================

// Incorrect events are retained for reference
// but excluded from scores and statistics.

export function voidMatchEvent(
  match: LiveMatch,
  eventId: string,
  userId: string,
): LiveMatch {
  if (!userId.trim()) {
    throw new Error("An authorised user is required.");
  }

  if (
    match.status !== "in_progress" &&
    match.status !== "interval" &&
    match.status !== "completed"
  ) {
    throw new Error("Events cannot be removed from this match.");
  }

  const existingEvent = match.events.find(
    (event) =>
      event.id === eventId &&
      event.matchId === match.id &&
      event.status === "active",
  );

  if (!existingEvent) {
    throw new Error("The selected match event could not be found.");
  }

  const now = new Date().toISOString();

  return {
    ...match,

    events: normaliseCards(match.events.map((event) =>
      event.id === eventId
        ? {
            ...event,
            status: "voided" as const,
            voidedAt: now,
            voidedBy: userId,
            updatedAt: now,
            updatedBy: userId,
          }
        : event,
    ), userId),

    updatedAt: now,
    updatedBy: userId,
  };
}

// ==========================================
// ACTIVE MATCH TIMELINE
// ==========================================

export function getMatchTimeline(match: LiveMatch): MatchEvent[] {
  return match.events
    .filter((event) => event.status === "active")
    .sort(
      (a, b) =>
        a.period - b.period ||
        a.elapsedSeconds - b.elapsedSeconds ||
        a.createdAt.localeCompare(b.createdAt),
    );
}

// ==========================================
// MATCH EVENT DISPLAY LABELS
// ==========================================

export function getMatchEventLabel(eventType: MatchEventType): string {
  const labels: Record<MatchEventType, string> = {
    goal: "Goal",
    opposition_goal: "Opposition Goal",
    opposition_penalty_scored: "Opposition Penalty Scored",
    opposition_penalty_missed: "Opposition Penalty Missed",
    penalty_scored: "Penalty Scored",
    penalty_missed: "Penalty Missed",
    own_goal: "Own Goal",
    opposition_own_goal: "Opposition Own Goal",
    yellow_card: "Yellow Card",
    second_yellow_card: "Second Yellow Card",
    red_card: "Red Card",
    opposition_yellow_card: "Opposition Yellow Card",
    opposition_second_yellow_card: "Opposition Second Yellow Card",
    opposition_red_card: "Opposition Red Card",
    substitution: "Substitution",
    injury: "Injury",
    note: "Match Note",
  };

  return labels[eventType];
}

// ==========================================
// MATCH EVENT MINUTE
// ==========================================

export function formatMatchEventMinute(
  match: LiveMatch,
  event: MatchEvent,
): string {
  const periodMinutes = match.format.minutesPerPeriod;

  const previousMinutes = (event.period - 1) * periodMinutes;

  const currentMinute = Math.max(1, Math.ceil(event.elapsedSeconds / 60));

  if (currentMinute > periodMinutes) {
    const additionalMinutes = currentMinute - periodMinutes;

    return `${previousMinutes + periodMinutes}` + `+${additionalMinutes}'`;
  }

  return `${previousMinutes + currentMinute}'`;
}

// ==========================================
// GET MATCHDAY PLAYER NAME
// ==========================================

export function getMatchPlayerName(
  match: LiveMatch,
  membershipId: string | null,
): string {
  if (!membershipId) {
    return "";
  }

  const player = match.squad.find((item) => item.membershipId === membershipId);

  if (!player) {
    return "Unknown Player";
  }

  return `${player.firstName} ${player.lastName}`;
}
