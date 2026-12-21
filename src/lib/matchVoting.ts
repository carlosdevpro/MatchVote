import type { LiveMatch, MatchVote, MatchVotingSession } from "../types";

// ==========================================
// MATCH VOTING VALIDATION
// ==========================================

function requireUser(userId: string): void {
  if (!userId.trim()) {
    throw new Error("An authorised user is required.");
  }
}

function requireVotingSession(match: LiveMatch): MatchVotingSession {
  if (!match.votingSession) {
    throw new Error("Voting has not been created for this match.");
  }

  return match.votingSession;
}

function updateVotingSession(
  match: LiveMatch,
  session: MatchVotingSession,
  userId: string,
): LiveMatch {
  requireUser(userId);

  return {
    ...match,
    votingSession: session,
    updatedAt: new Date().toISOString(),
    updatedBy: userId,
  };
}

// ==========================================
// OPEN MATCH VOTING
// ==========================================

export function openMatchVoting(match: LiveMatch, userId: string): LiveMatch {
  if (match.clock.currentPeriod !== 2 && match.status !== "completed") throw new Error("Voting opens in the second half.");
  requireUser(userId);

  if (
    match.status !== "in_progress" &&
    match.status !== "interval" &&
    match.status !== "completed"
  ) {
    throw new Error("The match must have started before voting can open.");
  }

  if (match.squad.length === 0) {
    throw new Error("Select a matchday squad before opening voting.");
  }

  const existingSession = match.votingSession;

  if (existingSession && existingSession.status !== "waiting") {
    throw new Error("Voting has already been opened for this match.");
  }

  const now = new Date().toISOString();

  const session: MatchVotingSession = {
    id: existingSession?.id ?? `MVMV-${match.id}`,
    matchId: match.id,

    status: "open",

    eligibleMembershipIds: match.squad.map((player) => player.membershipId),

    votes: [],

    openedAt: now,
    openedBy: userId,

    closedAt: null,
    closedBy: null,

    publishedAt: null,
    publishedBy: null,
  };

  return updateVotingSession(match, session, userId);
}

// ==========================================
// ADD LATE ARRIVALS TO VOTING
// ==========================================

export function refreshMatchVotingCandidates(
  match: LiveMatch,
  userId: string,
): LiveMatch {
  requireUser(userId);

  const session = requireVotingSession(match);

  if (session.status !== "open") {
    throw new Error("Voting must be open to update candidates.");
  }

  const eligibleMembershipIds = match.squad.map(
    (player) => player.membershipId,
  );

  return updateVotingSession(
    match,
    {
      ...session,
      eligibleMembershipIds,
    },
    userId,
  );
}

// ==========================================
// SUBMIT MATCH VOTE
// ==========================================

// Account authority must be checked by the
// context layer before calling this function.

export function submitMatchVote(
  match: LiveMatch,
  voterAccountId: string,
  playerMembershipId: string,
): LiveMatch {
  requireUser(voterAccountId);

  const session = requireVotingSession(match);

  if (match.status === "abandoned") {
    throw new Error("Voting is unavailable for an abandoned match.");
  }

  if (session.status !== "open") {
    throw new Error("Voting is not currently open.");
  }

  if (!session.eligibleMembershipIds.includes(playerMembershipId)) {
    throw new Error("This player is not eligible for voting.");
  }

  if (
    !match.squad.some((player) => player.membershipId === playerMembershipId)
  ) {
    throw new Error("This player is not in the matchday squad.");
  }

  if (session.votes.some((vote) => vote.voterAccountId === voterAccountId)) {
    throw new Error("This account has already voted in this match.");
  }

  const vote: MatchVote = {
    id: `MVV-${session.id}-${voterAccountId}`,

    sessionId: session.id,

    voterAccountId,
    playerMembershipId,

    submittedAt: new Date().toISOString(),
  };

  return updateVotingSession(
    match,
    {
      ...session,
      votes: [...session.votes, vote],
    },
    voterAccountId,
  );
}

// ==========================================
// CLOSE MATCH VOTING
// ==========================================

export function closeMatchVoting(match: LiveMatch, userId: string): LiveMatch {
  if (match.status !== "completed") throw new Error("Voting cannot close before full time.");
  requireUser(userId);

  const session = requireVotingSession(match);

  if (session.status !== "open") {
    throw new Error("Voting is not currently open.");
  }

  return updateVotingSession(
    match,
    {
      ...session,
      status: "closed",
      closedAt: new Date().toISOString(),
      closedBy: userId,
    },
    userId,
  );
}

// ==========================================
// REOPEN MATCH VOTING
// ==========================================

export function reopenMatchVoting(match: LiveMatch, userId: string): LiveMatch {
  requireUser(userId);

  const session = requireVotingSession(match);

  if (match.status === "abandoned") {
    throw new Error("Voting cannot reopen for an abandoned match.");
  }

  if (session.status !== "closed") {
    throw new Error("Only closed voting can be reopened.");
  }

  if (session.publishedAt) {
    throw new Error("Published voting results cannot be reopened.");
  }

  return updateVotingSession(
    match,
    {
      ...session,

      status: "open",

      eligibleMembershipIds: match.squad.map((player) => player.membershipId),

      closedAt: null,
      closedBy: null,
    },
    userId,
  );
}

// ==========================================
// CANCEL MATCH VOTING
// ==========================================

export function cancelMatchVoting(match: LiveMatch, userId: string): LiveMatch {
  requireUser(userId);

  const session = requireVotingSession(match);

  if (session.publishedAt) {
    throw new Error("Published voting cannot be cancelled.");
  }

  if (session.status === "cancelled") {
    throw new Error("Voting has already been cancelled.");
  }

  return updateVotingSession(
    match,
    {
      ...session,

      status: "cancelled",

      closedAt: new Date().toISOString(),
      closedBy: userId,
    },
    userId,
  );
}

// ==========================================
// VOTING RESULTS
// ==========================================

export interface MatchVotingResult {
  playerId: string;
  membershipId: string;

  firstName: string;
  lastName: string;

  shirtNumber: number | null;

  votes: number;
  percentage: number;

  isWinner: boolean;
}

export interface MatchVotingSummary {
  totalVotes: number;
  eligiblePlayers: number;
  winnerMembershipIds: string[];
  results: MatchVotingResult[];
}

export function getMatchVotingSummary(match: LiveMatch): MatchVotingSummary {
  const session = match.votingSession;

  if (!session || session.status === "cancelled") {
    return {
      totalVotes: 0,
      eligiblePlayers: 0,
      winnerMembershipIds: [],
      results: [],
    };
  }

  const eligiblePlayers = match.squad.filter((player) =>
    session.eligibleMembershipIds.includes(player.membershipId),
  );

  const eligibleIds = new Set(
    eligiblePlayers.map((player) => player.membershipId),
  );

  const voteTotals = new Map<string, number>();
  const countedVoters = new Set<string>();

  for (const vote of session.votes) {
    if (
      vote.sessionId !== session.id ||
      !eligibleIds.has(vote.playerMembershipId) ||
      countedVoters.has(vote.voterAccountId)
    ) {
      continue;
    }

    countedVoters.add(vote.voterAccountId);

    voteTotals.set(
      vote.playerMembershipId,
      (voteTotals.get(vote.playerMembershipId) ?? 0) + 1,
    );
  }

  const totalVotes = countedVoters.size;

  const highestVotes = Math.max(0, ...Array.from(voteTotals.values()));

  const results: MatchVotingResult[] = eligiblePlayers.map((player) => {
    const votes = voteTotals.get(player.membershipId) ?? 0;

    return {
      playerId: player.playerId,
      membershipId: player.membershipId,

      firstName: player.firstName,
      lastName: player.lastName,

      shirtNumber: player.shirtNumber,

      votes,

      percentage: totalVotes > 0 ? (votes / totalVotes) * 100 : 0,

      isWinner: highestVotes > 0 && votes === highestVotes,
    };
  });

  results.sort(
    (a, b) =>
      b.votes - a.votes ||
      a.lastName.localeCompare(b.lastName) ||
      a.firstName.localeCompare(b.firstName),
  );

  return {
    totalVotes,

    eligiblePlayers: eligiblePlayers.length,

    winnerMembershipIds: results
      .filter((result) => result.isWinner)
      .map((result) => result.membershipId),

    results,
  };
}

// ==========================================
// PUBLISH MATCH VOTING RESULTS
// ==========================================

export function publishMatchVotingResults(
  match: LiveMatch,
  userId: string,
): LiveMatch {
  requireUser(userId);

  const session = requireVotingSession(match);

  if (match.status !== "completed") {
    throw new Error("Complete the match before publishing results.");
  }

  if (session.status !== "closed") {
    throw new Error("Close voting before publishing results.");
  }

  if (session.publishedAt) {
    throw new Error("Voting results have already been published.");
  }

  const summary = getMatchVotingSummary(match);

  if (summary.totalVotes === 0) {
    throw new Error("There are no votes to publish.");
  }

  return updateVotingSession(
    match,
    {
      ...session,

      publishedAt: new Date().toISOString(),
      publishedBy: userId,
    },
    userId,
  );
}

// ==========================================
// CHECK WHETHER AN ACCOUNT HAS VOTED
// ==========================================

export function hasAccountVoted(match: LiveMatch, accountId: string): boolean {
  return (
    match.votingSession?.votes.some(
      (vote) => vote.voterAccountId === accountId,
    ) ?? false
  );
}

// ==========================================
// GET PUBLISHED VOTING RESULTS
// ==========================================

export function getPublishedMatchVotingSummary(
  match: LiveMatch,
): MatchVotingSummary | null {
  const session = match.votingSession;

  if (
    match.status !== "completed" ||
    !session ||
    session.status !== "closed" ||
    !session.publishedAt
  ) {
    return null;
  }

  return getMatchVotingSummary(match);
}

export function finalizeMatchAwards(match: LiveMatch, membershipId: string, userId: string): LiveMatch {
  if (match.status !== "completed" || !match.squad.some(p => p.membershipId === membershipId)) throw new Error("Select a matchday player after full time.");
  if (match.votingSession?.publishedAt) throw new Error("Awards already published.");
  const closed = match.votingSession?.status === "open" ? closeMatchVoting(match,userId) : match;
  if (closed.votingSession?.status !== "closed") throw new Error("Open voting first.");
  const now = new Date().toISOString();
  return {...closed, managerAwardMembershipId: membershipId, votingSession: {...closed.votingSession, publishedAt: now, publishedBy: userId}, updatedAt: now, updatedBy: userId};
}
