import type { LiveMatch, PlayerMatchStatistics } from "../types";

// ==========================================
// INDIVIDUAL PLAYER MATCH STATISTICS
// ==========================================

export function getPlayerMatchStatistics(
  match: LiveMatch,
  membershipId: string,
): PlayerMatchStatistics | null {
  const player = match.squad.find((item) => item.membershipId === membershipId);

  if (!player) {
    return null;
  }

  // Only completed matches contribute
  // towards official player statistics.

  if (match.status !== "completed") {
    return null;
  }

  const statistics: PlayerMatchStatistics = {
    matchId: match.id,
    fixtureId: match.fixtureId,

    playerId: player.playerId,
    membershipId: player.membershipId,

    teamId: match.teamId,
    season: match.season,

    appearances: 1,
    starts: player.isStartingPlayer ? 1 : 0,

    goals: 0,
    assists: 0,
    ownGoals: 0,

    yellowCards: 0,
    redCards: 0,

    penaltiesScored: 0,
    penaltiesMissed: 0,

    playerOfTheMatchAwards: 0,
    managerPlayerOfTheMatchAwards: 0,
  };

  for (const event of match.events) {
    if (event.status !== "active") {
      continue;
    }

    if (event.playerMembershipId === membershipId) {
      switch (event.eventType) {
        case "goal":
          statistics.goals += 1;
          break;

        case "penalty_scored":
          statistics.goals += 1;
          statistics.penaltiesScored += 1;
          break;

        case "penalty_missed":
          statistics.penaltiesMissed += 1;
          break;

        case "own_goal":
          statistics.ownGoals += 1;
          break;

        case "yellow_card":
          statistics.yellowCards += 1;
          break;

        case "second_yellow_card":
          statistics.yellowCards += 1;
          statistics.redCards += 1;
          break;

        case "red_card":
          statistics.redCards += 1;
          break;
      }
    }

    if (
      event.eventType === "goal" &&
      event.assistMembershipId === membershipId
    ) {
      statistics.assists += 1;
    }
  }

  const winners = getPublishedMatchVotingWinners(match);

  if (winners.includes(membershipId)) {
    statistics.playerOfTheMatchAwards = 1;
  }

  return statistics;
}

// ==========================================
// PUBLISHED VOTING WINNERS
// ==========================================

export function getPublishedMatchVotingWinners(match: LiveMatch): string[] {
  const session = match.votingSession;

  if (!session || session.status !== "closed" || !session.publishedAt) {
    return [];
  }

  const eligibleIds = new Set(session.eligibleMembershipIds);

  const squadIds = new Set(match.squad.map((player) => player.membershipId));

  const totals = new Map<string, number>();

  const countedVoters = new Set<string>();

  for (const vote of session.votes) {
    if (
      vote.sessionId !== session.id ||
      !eligibleIds.has(vote.playerMembershipId) ||
      !squadIds.has(vote.playerMembershipId) ||
      countedVoters.has(vote.voterAccountId)
    ) {
      continue;
    }

    countedVoters.add(vote.voterAccountId);

    totals.set(
      vote.playerMembershipId,
      (totals.get(vote.playerMembershipId) ?? 0) + 1,
    );
  }

  if (totals.size === 0) {
    return [];
  }

  const highestTotal = Math.max(...Array.from(totals.values()));

  return Array.from(totals.entries())
    .filter(([, total]) => total === highestTotal)
    .map(([membershipId]) => membershipId);
}

// ==========================================
// COMPLETE MATCH SQUAD STATISTICS
// ==========================================

export function getMatchSquadStatistics(
  match: LiveMatch,
): PlayerMatchStatistics[] {
  if (match.status !== "completed") {
    return [];
  }

  return match.squad
    .map((player) => getPlayerMatchStatistics(match, player.membershipId))
    .filter(
      (statistics): statistics is PlayerMatchStatistics => statistics !== null,
    );
}

// ==========================================
// PLAYER STATISTICS TOTALS
// ==========================================

export interface PlayerStatisticsTotals {
  managerPlayerOfTheMatchAwards: number;
  appearances: number;
  starts: number;

  goals: number;
  assists: number;
  ownGoals: number;

  yellowCards: number;
  redCards: number;

  penaltiesScored: number;
  penaltiesMissed: number;

  playerOfTheMatchAwards: number;
}

export function createEmptyPlayerStatistics(): PlayerStatisticsTotals {
  return {
    appearances: 0,
    starts: 0,

    goals: 0,
    assists: 0,
    ownGoals: 0,

    yellowCards: 0,
    redCards: 0,

    penaltiesScored: 0,
    penaltiesMissed: 0,

    playerOfTheMatchAwards: 0,
    managerPlayerOfTheMatchAwards: 0,
  };
}

// ==========================================
// COMBINE PLAYER STATISTICS
// ==========================================

export function combinePlayerStatistics(
  records: PlayerMatchStatistics[],
): PlayerStatisticsTotals {
  const totals = createEmptyPlayerStatistics();

  const countedFixtures = new Set<string>();

  for (const record of records) {
    const recordKey = `${record.fixtureId}:${record.playerId}`;

    if (countedFixtures.has(recordKey)) {
      continue;
    }

    countedFixtures.add(recordKey);

    totals.appearances += record.appearances;
    totals.starts += record.starts;

    totals.goals += record.goals;
    totals.assists += record.assists;
    totals.ownGoals += record.ownGoals;

    totals.yellowCards += record.yellowCards;
    totals.redCards += record.redCards;

    totals.penaltiesScored += record.penaltiesScored;
    totals.penaltiesMissed += record.penaltiesMissed;

    totals.playerOfTheMatchAwards += record.playerOfTheMatchAwards;
    totals.managerPlayerOfTheMatchAwards += record.managerPlayerOfTheMatchAwards;
  }

  return totals;
}

// ==========================================
// PLAYER MATCH HISTORY
// ==========================================

export interface PlayerStatisticsFilter {
  teamId?: string;
  season?: string;
  membershipId?: string;
}

export function getPlayerMatchHistory(
  playerId: string,
  matches: LiveMatch[],
  filter: PlayerStatisticsFilter = {},
): PlayerMatchStatistics[] {
  const records: PlayerMatchStatistics[] = [];

  const countedFixtures = new Set<string>();

  for (const match of matches) {
    if (match.status !== "completed") {
      continue;
    }

    if (filter.teamId && match.teamId !== filter.teamId) {
      continue;
    }

    if (filter.season && match.season !== filter.season) {
      continue;
    }

    if (countedFixtures.has(match.fixtureId)) {
      continue;
    }

    const player = match.squad.find(
      (item) =>
        item.playerId === playerId &&
        (!filter.membershipId || item.membershipId === filter.membershipId),
    );

    if (!player) {
      continue;
    }

    const statistics = getPlayerMatchStatistics(match, player.membershipId);

    if (statistics) {
      records.push(statistics);
      countedFixtures.add(match.fixtureId);
    }
  }

  return records;
}

// ==========================================
// PLAYER SEASON AND CAREER STATISTICS
// ==========================================

export function getPlayerStatistics(
  playerId: string,
  matches: LiveMatch[],
  filter: PlayerStatisticsFilter = {},
): PlayerStatisticsTotals {
  const records = getPlayerMatchHistory(playerId, matches, filter);

  return combinePlayerStatistics(records);
}

// ==========================================
// TEAM SEASON PLAYER STATISTICS
// ==========================================

export interface TeamPlayerStatistics extends PlayerStatisticsTotals {
  playerId: string;
  membershipId: string;

  firstName: string;
  lastName: string;

  shirtNumber: number | null;

  teamId: string;
  season: string;
}

export function getTeamSeasonStatistics(
  teamId: string,
  season: string,
  matches: LiveMatch[],
): TeamPlayerStatistics[] {
  const players = new Map<string, TeamPlayerStatistics>();

  const completedMatches = matches
    .filter(
      (match) =>
        match.teamId === teamId &&
        match.season === season &&
        match.status === "completed",
    )
    .sort(
      (a, b) =>
        b.fixtureDate.localeCompare(a.fixtureDate) ||
        b.createdAt.localeCompare(a.createdAt),
    );

  for (const match of completedMatches) {
    for (const player of match.squad) {
      if (players.has(player.membershipId)) {
        continue;
      }

      const totals = getPlayerStatistics(player.playerId, completedMatches, {
        teamId,
        season,
        membershipId: player.membershipId,
      });

      players.set(player.membershipId, {
        playerId: player.playerId,
        membershipId: player.membershipId,

        firstName: player.firstName,
        lastName: player.lastName,

        shirtNumber: player.shirtNumber,

        teamId,
        season,

        ...totals,
      });
    }
  }

  return Array.from(players.values()).sort(
    (a, b) =>
      b.appearances - a.appearances ||
      a.lastName.localeCompare(b.lastName) ||
      a.firstName.localeCompare(b.firstName),
  );
}
