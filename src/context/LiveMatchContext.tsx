import { getMatchElapsedSeconds } from "../lib/liveMatches";
import {
  createContext,
  useContext, useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useClubs } from "./ClubContext";
import { useFixtures } from "./FixtureContext";
import { usePlayerAccounts } from "./PlayerAccountContext";
import { usePlayers } from "./PlayerContext";

import type { CreateMatchEventInput, LiveMatch, MatchFormat } from "../types";

import {
  abandonLiveMatch,
  adjustMatchClock,
  completeLiveMatch,
  createLiveMatch,
  endMatchPeriod,
  findLiveMatchByFixture,
  pauseMatchClock,
  resumeMatchClock,
  startLiveMatch,
  startNextMatchPeriod,
  updateMatchFormat,
  updateMatchSquad,
} from "../lib/liveMatches";

import {
  addMatchEvent,
  updateMatchEvent,
  voidMatchEvent,
} from "../lib/matchEvents";

import {
  finalizeMatchAwards,
  getPublishedMatchVotingSummary,
  cancelMatchVoting,
  closeMatchVoting,
  openMatchVoting,
  publishMatchVotingResults,
  refreshMatchVotingCandidates,
  reopenMatchVoting,
  submitMatchVote,
} from "../lib/matchVoting";

import {
  getPlayerStatistics,
  getTeamSeasonStatistics,
  type PlayerStatisticsTotals,
  type TeamPlayerStatistics,
} from "../lib/matchStatistics";

// ==========================================
// CONTEXT INTERFACE
// ==========================================

export type AccountMatchView = {
  match: Omit<LiveMatch, "votingSession">;
  votingStatus: "open" | "closed" | "waiting" | "cancelled" | null;
  candidates: LiveMatch["squad"];
  hasVoted: boolean;
  published: ReturnType<typeof getPublishedMatchVotingSummary>;
};

interface LiveMatchContextValue {
  finalizeAwards(matchId: string, membershipId: string): LiveMatch;
  getAccountMatch: (fixtureId: string) => AccountMatchView | null;
  activeTeamMatches: LiveMatch[];

  getMatchById: (matchId: string) => LiveMatch | null;

  getMatchByFixture: (fixtureId: string) => LiveMatch | null;

  prepareMatch: (fixtureId: string, format: MatchFormat) => LiveMatch;

  saveMatchFormat: (matchId: string, format: MatchFormat) => LiveMatch;

  saveMatchSquad: (matchId: string, membershipIds: string[]) => LiveMatch;

  startMatch: (matchId: string) => LiveMatch;

  pauseClock: (matchId: string) => LiveMatch;

  resumeClock: (matchId: string) => LiveMatch;

  adjustClock: (matchId: string, elapsedSeconds: number) => LiveMatch;

  endPeriod: (matchId: string) => LiveMatch;

  startNextPeriod: (matchId: string) => LiveMatch;

  finishMatch: (matchId: string) => LiveMatch;

  abandonMatch: (matchId: string) => LiveMatch;

  recordEvent: (matchId: string, input: CreateMatchEventInput) => LiveMatch;

  editEvent: (
    matchId: string,
    eventId: string,
    input: CreateMatchEventInput,
  ) => LiveMatch;

  removeEvent: (matchId: string, eventId: string) => LiveMatch;

  openVoting: (matchId: string) => LiveMatch;

  closeVoting: (matchId: string) => LiveMatch;

  reopenVoting: (matchId: string) => LiveMatch;

  cancelVoting: (matchId: string) => LiveMatch;

  publishVoting: (matchId: string) => LiveMatch;

  castVote: (matchId: string, membershipId: string) => void;

  getPlayerSeasonStatistics: (playerId: string) => PlayerStatisticsTotals;

  getActiveTeamStatistics: () => TeamPlayerStatistics[];
}

const LiveMatchContext = createContext<LiveMatchContextValue | undefined>(
  undefined,
);

// ==========================================
// PROVIDER
// ==========================================

export function LiveMatchProvider({ children }: { children: ReactNode }) {
  const { activeTeam, getTeamById } = useClubs();

  const { getFixtureById, getFixturePlayers } = useFixtures();

  const { activePlayerAccount, getActiveAccountPlayers } = usePlayerAccounts();

  const { playerIdentities, getActiveTeamPlayers } = usePlayers();

  const [matches, setMatches] = useState<LiveMatch[]>([]);

  // Keep the latest match records available
  // to consecutive management actions.

  const matchesRef = useRef<LiveMatch[]>([]);

  // Temporary development user.
  // Production authentication comes later.

  const userId = "demo-user-001";

  // ========================================
  // MANAGEMENT AUTHORITY
  // ========================================

  function requireManagement(teamId: string, season: string): void {
    if (!__DEV__) {
      throw new Error("Live match management is currently development only.");
    }

    if (activePlayerAccount) {
      throw new Error("Player accounts cannot manage live matches.");
    }

    if (
      !activeTeam ||
      activeTeam.status !== "active" ||
      activeTeam.id !== teamId ||
      activeTeam.season !== season
    ) {
      throw new Error("Select the correct active team.");
    }
  }

  // ========================================
  // INTERNAL MATCH LOOKUP
  // ========================================

  function findMatch(matchId: string): LiveMatch | null {
    return matchesRef.current.find((match) => match.id === matchId) ?? null;
  }

  function requireMatch(matchId: string): LiveMatch {
    const match = findMatch(matchId);

    if (!match) {
      throw new Error("The selected live match could not be found.");
    }

    return match;
  }

  function requireManagedMatch(matchId: string): LiveMatch {
    const match = requireMatch(matchId);

    requireManagement(match.teamId, match.season);

    return match;
  }

  // ========================================
  // SAVE MATCH RECORD
  // ========================================

  function saveMatch(match: LiveMatch): LiveMatch {
    const exists = matchesRef.current.some((item) => item.id === match.id);

    const nextMatches = exists
      ? matchesRef.current.map((item) => (item.id === match.id ? match : item))
      : [...matchesRef.current, match];

    matchesRef.current = nextMatches;

    setMatches(nextMatches);

    return match;
  }

  // ========================================
  // MANAGER MATCH LOOKUPS
  // ========================================

  function canManageMatch(match: LiveMatch): boolean {
    return Boolean(
      __DEV__ &&
      !activePlayerAccount &&
      activeTeam &&
      activeTeam.status === "active" &&
      activeTeam.id === match.teamId &&
      activeTeam.season === match.season,
    );
  }

  const activeTeamMatches = matches.filter(canManageMatch);

  function getMatchById(matchId: string): LiveMatch | null {
    const match = findMatch(matchId);

    if (!match || !canManageMatch(match)) {
      return null;
    }

    return match;
  }

  function getMatchByFixture(fixtureId: string): LiveMatch | null {
    const match = findLiveMatchByFixture(fixtureId, matchesRef.current);

    if (!match || !canManageMatch(match)) {
      return null;
    }

    return match;
  }

  // ========================================
  // MATCH PREPARATION
  // ========================================

  function prepareMatch(fixtureId: string, format: MatchFormat): LiveMatch {
    const fixture = getFixtureById(fixtureId);

    if (!fixture) {
      throw new Error("The selected fixture could not be found.");
    }

    requireManagement(fixture.teamId, fixture.season);

    const existingMatch = getMatchByFixture(fixtureId);

    if (existingMatch) {
      return existingMatch;
    }

    const team = getTeamById(fixture.teamId);

    if (!team) {
      throw new Error("The fixture team could not be found.");
    }

    const match = createLiveMatch(
      {
        fixtureId,
        format,
      },
      fixture,
      team,
      userId,
      matchesRef.current,
    );

    return saveMatch(match);
  }

  // ========================================
  // MATCH FORMAT
  // ========================================

  function saveMatchFormat(matchId: string, format: MatchFormat): LiveMatch {
    const match = requireManagedMatch(matchId);

    return saveMatch(updateMatchFormat(match, format, userId));
  }

  // ========================================
  // MATCHDAY SQUAD
  // ========================================

  function saveMatchSquad(matchId: string, membershipIds: string[]): LiveMatch {
    const match = requireManagedMatch(matchId);

    const players = getFixturePlayers(match.fixtureId);

    // Grassroots reporting:
    // No starting lineup is required.
    // Availability does not restrict selection.

    let updatedMatch = updateMatchSquad(
      match,
      membershipIds,
      [],
      players,
      userId,
    );

    // Include late arrivals in open voting.

    if (updatedMatch.votingSession?.status === "open") {
      updatedMatch = refreshMatchVotingCandidates(updatedMatch, userId);
    }

    return saveMatch(updatedMatch);
  }

  // ========================================
  // MATCH CLOCK CONTROLS
  // ========================================

  function startMatch(matchId: string): LiveMatch {
    const match = requireManagedMatch(matchId);

    const fixture = getFixtureById(match.fixtureId);

    if (!fixture) {
      throw new Error("The original fixture could not be found.");
    }

    const activeMembershipIds = new Set(
      getActiveTeamPlayers(match.teamId)
        .filter((player) => player.season === match.season)
        .map((player) => player.membershipId),
    );

    if (
      match.squad.some(
        (player) => !activeMembershipIds.has(player.membershipId),
      )
    ) {
      throw new Error(
        "Review the matchday squad before starting. A selected player is no longer active.",
      );
    }

    return saveMatch(startLiveMatch(match, fixture, userId));
  }

  function pauseClock(matchId: string): LiveMatch {
    return saveMatch(pauseMatchClock(requireManagedMatch(matchId), userId));
  }

  function adjustClock(matchId: string, elapsedSeconds: number): LiveMatch {
    return saveMatch(adjustMatchClock(requireManagedMatch(matchId), elapsedSeconds, userId));
  }

  function resumeClock(matchId: string): LiveMatch {
    return saveMatch(resumeMatchClock(requireManagedMatch(matchId), userId));
  }

  function endPeriod(matchId: string): LiveMatch {
    return saveMatch(endMatchPeriod(requireManagedMatch(matchId), userId));
  }

  function startNextPeriod(matchId: string): LiveMatch {
    return saveMatch(
      startNextMatchPeriod(requireManagedMatch(matchId), userId),
    );
  }

  function finishMatch(matchId: string): LiveMatch {
    return saveMatch(completeLiveMatch(requireManagedMatch(matchId), userId));
  }

  function abandonMatch(matchId: string): LiveMatch {
    return saveMatch(abandonLiveMatch(requireManagedMatch(matchId), userId));
  }

  // ========================================
  // MATCH EVENT REPORTING
  // ========================================

  function recordEvent(
    matchId: string,
    input: CreateMatchEventInput,
  ): LiveMatch {
    return saveMatch(
      addMatchEvent(requireManagedMatch(matchId), input, userId),
    );
  }

  function editEvent(
    matchId: string,
    eventId: string,
    input: CreateMatchEventInput,
  ): LiveMatch {
    return saveMatch(
      updateMatchEvent(requireManagedMatch(matchId), eventId, input, userId),
    );
  }

  function removeEvent(matchId: string, eventId: string): LiveMatch {
    return saveMatch(
      voidMatchEvent(requireManagedMatch(matchId), eventId, userId),
    );
  }

  // ========================================
  // MANAGER VOTING CONTROLS
  // ========================================

  function openVoting(matchId: string): LiveMatch {
    return saveMatch(openMatchVoting(requireManagedMatch(matchId), userId));
  }

  function closeVoting(matchId: string): LiveMatch {
    return saveMatch(closeMatchVoting(requireManagedMatch(matchId), userId));
  }

  function reopenVoting(matchId: string): LiveMatch {
    return saveMatch(reopenMatchVoting(requireManagedMatch(matchId), userId));
  }

  function cancelVoting(matchId: string): LiveMatch {
    return saveMatch(cancelMatchVoting(requireManagedMatch(matchId), userId));
  }

  function publishVoting(matchId: string): LiveMatch {
    return saveMatch(
      publishMatchVotingResults(requireManagedMatch(matchId), userId),
    );
  }

  // ========================================
  // PLAYER ACCOUNT VOTING
  // ========================================

  function getAccountMatch(fixtureId: string): AccountMatchView | null {
    if (!__DEV__ || !activePlayerAccount) return null;
    const match = findLiveMatchByFixture(fixtureId, matchesRef.current);
    if (!match || match.status === "preparing") return null;
    const team = getTeamById(match.teamId);
    if (!team || team.status !== "active" || team.season !== match.season) return null;
    const linked = new Set(getActiveAccountPlayers(playerIdentities).map(player => player.id));
    if (!getActiveTeamPlayers(match.teamId).some(player => player.season === match.season && linked.has(player.id))) return null;
    const { votingSession, ...publicMatch } = match;
    return {
      match: publicMatch,
      votingStatus: votingSession?.status ?? null,
      candidates: votingSession?.status === "open" ? match.squad.filter(player => votingSession.eligibleMembershipIds.includes(player.membershipId)) : [],
      hasVoted: Boolean(votingSession?.votes.some(vote => vote.voterAccountId === activePlayerAccount.id)),
      published: getPublishedMatchVotingSummary(match),
    };
  }

  useEffect(() => {
    if (!__DEV__) return;
    const tick = () => {
      for (const match of matchesRef.current) {
        if (match.status === "in_progress" && match.clock.currentPeriod === 2 && (!match.votingSession || match.votingSession.status === "waiting") && getMatchElapsedSeconds(match) >= Math.max(0, match.format.minutesPerPeriod - 10) * 60) {
          saveMatch(openMatchVoting(match, userId));
        }
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, []);

  function castVote(matchId: string, membershipId: string): void {
    if (!__DEV__ || !activePlayerAccount) {
      throw new Error("Select an authorised player account.");
    }

    const match = requireMatch(matchId);

    const team = getTeamById(match.teamId);

    if (!team || team.status !== "active" || team.season !== match.season) {
      throw new Error("This match is no longer available.");
    }

    const linkedPlayerIds = new Set(
      getActiveAccountPlayers(playerIdentities).map((player) => player.id),
    );

    const authorised = getActiveTeamPlayers(match.teamId).some(
      (player) =>
        player.season === match.season && linkedPlayerIds.has(player.id),
    );

    if (!authorised) {
      throw new Error("This account is not authorised to vote for this team.");
    }

    saveMatch(submitMatchVote(match, activePlayerAccount.id, membershipId));
  }

  // ========================================
  // PLAYER SEASON STATISTICS
  // ========================================

  function getPlayerSeasonStatistics(playerId: string): PlayerStatisticsTotals {
    if (!activeTeam) {
      throw new Error("Select an active team.");
    }

    requireManagement(activeTeam.id, activeTeam.season);

    return getPlayerStatistics(playerId, matchesRef.current, {
      teamId: activeTeam.id,
      season: activeTeam.season,
    });
  }

  function getActiveTeamStatistics(): TeamPlayerStatistics[] {
    if (!activeTeam) {
      return [];
    }

    requireManagement(activeTeam.id, activeTeam.season);

    return getTeamSeasonStatistics(
      activeTeam.id,
      activeTeam.season,
      matchesRef.current,
    );
  }

  // ========================================
  // CONTEXT PROVIDER
  // ========================================

  return (
    <LiveMatchContext.Provider
      value={{
        activeTeamMatches,

        getMatchById,
        getMatchByFixture,

        prepareMatch,
        saveMatchFormat,
        saveMatchSquad,

        startMatch,
        pauseClock,
        resumeClock,
        adjustClock,
        endPeriod,
        startNextPeriod,
        finishMatch,
        abandonMatch,

        recordEvent,
        editEvent,
        removeEvent,

        openVoting,
        closeVoting,
        reopenVoting,
        cancelVoting,
        publishVoting,

        finalizeAwards: (matchId, membershipId) => saveMatch(finalizeMatchAwards(requireManagedMatch(matchId), membershipId, userId)),
        castVote,
        getAccountMatch,

        getPlayerSeasonStatistics,
        getActiveTeamStatistics,
      }}
    >
      {children}
    </LiveMatchContext.Provider>
  );
}

// ==========================================
// LIVE MATCH HOOK
// ==========================================

export function useLiveMatches(): LiveMatchContextValue {
  const context = useContext(LiveMatchContext);

  if (!context) {
    throw new Error("useLiveMatches must be used inside LiveMatchProvider.");
  }

  return context;
}
