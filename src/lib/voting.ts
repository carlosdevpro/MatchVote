import type { Votes } from "../types";

// =====================================
// MATCHVOTE - VOTING LOGIC
// =====================================

// =====================================
// CALCULATE TOTAL VOTES
// =====================================

export function getTotalVotes(votes: Votes): number {
  return Object.keys(votes).length;
}

// =====================================
// CHECK IF A PARENT HAS ALREADY VOTED
// =====================================

export function hasParentVoted(votes: Votes, parent: string): boolean {
  return Object.prototype.hasOwnProperty.call(votes, parent);
}

// =====================================
// CALCULATE VOTING PARTICIPATION
// =====================================

export function getParticipation(
  totalVotes: number,
  totalParents: number,
): number {
  if (totalParents === 0) {
    return 0;
  }

  return Math.round((totalVotes / totalParents) * 100);
}

// =====================================
// IDENTIFY PARENTS YET TO VOTE
// =====================================

export function getOutstandingParents(
  parents: string[],
  votes: Votes,
): string[] {
  return parents.filter((parent) => !hasParentVoted(votes, parent));
}

// =====================================
// CALCULATE VOTES FOR EACH PLAYER
// =====================================

export function getVoteBreakdown(
  players: string[],
  votes: Votes,
): Record<string, number> {
  const breakdown: Record<string, number> = Object.create(null);

  // Start every player with zero votes.

  players.forEach((player) => {
    breakdown[player] = 0;
  });

  // Count each submitted vote.

  Object.values(votes).forEach((player) => {
    // Only count votes for recognised players.

    if (Object.prototype.hasOwnProperty.call(breakdown, player)) {
      breakdown[player] += 1;
    }
  });

  return breakdown;
}

// =====================================
// CALCULATE PARENTS' MOTM WINNERS
// =====================================

export function getWinners(players: string[], votes: Votes): string[] {
  const breakdown = getVoteBreakdown(players, votes);

  // Find the highest number of votes.

  const highestVotes = Math.max(0, ...Object.values(breakdown));

  // No votes means no winner.

  if (highestVotes === 0) {
    return [];
  }

  // Return every player with the highest
  // number of votes, allowing joint winners.

  return players.filter((player) => breakdown[player] === highestVotes);
}
