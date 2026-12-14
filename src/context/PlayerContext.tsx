// ==========================================
// MATCHVOTE PLAYER CONTEXT
// ==========================================

import { createContext, useContext, useState, type ReactNode } from "react";

import {
  demoPlayerIdentities,
  demoPlayerMemberships,
} from "../constants/devDemoData";

import type {
  CreatePlayerInput,
  PlayerIdentity,
  PlayerMembership,
  TeamPlayer,
  UpdatePlayerInput,
} from "../types";

import {
  combinePlayerMembership,
  createPlayerIdentity,
  createPlayerMembership,
  findPlayerByRegistrationNumber,
  getTeamPlayersFromMemberships,
  updatePlayerIdentity,
  updatePlayerMembership,
} from "../lib/players";

import { useClubs } from "./ClubContext";

// ==========================================
// COMPATIBLE TEAM PLAYER RECORD
// ==========================================

// Existing screens currently support active
// and archived players only.
//
// Pending and rejected memberships will be
// managed separately.

type ManagedTeamPlayer = TeamPlayer & {
  status: "active" | "archived";
};

// ==========================================
// CONTEXT INTERFACE
// ==========================================

interface PlayerContextType {
  // Combined player records for existing screens.

  players: ManagedTeamPlayer[];

  // Permanent global player identities.

  playerIdentities: PlayerIdentity[];

  // Individual team memberships.

  playerMemberships: PlayerMembership[];

  // Currently selected team.

  activeTeamPlayers: ManagedTeamPlayer[];
  activeTeamArchivedPlayers: ManagedTeamPlayer[];

  // Development demo loader.

  loadDemoPlayers: () => void;

  // Player registration.

  registerPlayer: (
    input: CreatePlayerInput,
    createdBy: string,
  ) => ManagedTeamPlayer;

  // Player retrieval.

  getPlayerByRegistrationNumber: (
    registrationNumber: string,
  ) => PlayerIdentity | null;

  getPlayerById: (playerId: string) => ManagedTeamPlayer | null;

  getTeamPlayers: (teamId: string) => ManagedTeamPlayer[];

  getActiveTeamPlayers: (teamId: string) => ManagedTeamPlayer[];

  getArchivedTeamPlayers: (teamId: string) => ManagedTeamPlayer[];

  // Player management.

  updatePlayer: (playerId: string, input: UpdatePlayerInput) => void;

  updatePlayerPhoto: (playerId: string, photoUri: string) => void;

  removePlayerPhoto: (playerId: string) => void;

  // Player counts.

  getTeamPlayerCount: (teamId: string) => number;

  getClubPlayerCount: (clubId: string) => number;
}

// ==========================================
// PROVIDER PROPERTIES
// ==========================================

interface PlayerProviderProps {
  children: ReactNode;
}

// ==========================================
// CREATE CONTEXT
// ==========================================

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

// ==========================================
// MEMBERSHIP STATUS FILTER
// ==========================================

function isManagedTeamPlayer(player: TeamPlayer): player is ManagedTeamPlayer {
  return player.status === "active" || player.status === "archived";
}

// ==========================================
// PLAYER PROVIDER
// ==========================================

export function PlayerProvider({ children }: PlayerProviderProps) {
  const { teams, activeTeam, getTeamById } = useClubs();

  // ========================================
  // PERMANENT PLAYER STORAGE
  // ========================================

  const [playerIdentities, setPlayerIdentities] = useState<PlayerIdentity[]>(
    [],
  );

  // ========================================
  // TEAM MEMBERSHIP STORAGE
  // ========================================

  const [playerMemberships, setPlayerMemberships] = useState<
    PlayerMembership[]
  >([]);

  // ========================================
  // RETRIEVE PLAYERS FOR A TEAM
  // ========================================

  function getTeamPlayers(teamId: string): ManagedTeamPlayer[] {
    const team = getTeamById(teamId);

    if (!team) {
      return [];
    }

    return getTeamPlayersFromMemberships(
      team.id,
      team.season,
      playerIdentities,
      playerMemberships,
    ).filter(isManagedTeamPlayer);
  }

  // ========================================
  // RETRIEVE ACTIVE TEAM PLAYERS
  // ========================================

  function getActiveTeamPlayers(teamId: string): ManagedTeamPlayer[] {
    return getTeamPlayers(teamId).filter(
      (player) => player.status === "active",
    );
  }

  // ========================================
  // RETRIEVE ARCHIVED TEAM PLAYERS
  // ========================================

  function getArchivedTeamPlayers(teamId: string): ManagedTeamPlayer[] {
    return getTeamPlayers(teamId).filter(
      (player) => player.status === "archived",
    );
  }

  // ========================================
  // DERIVED PLAYER RECORDS
  // ========================================

  // These records are calculated rather than
  // stored separately.

  const players = teams.flatMap((team) => getTeamPlayers(team.id));

  // ========================================
  // CURRENTLY SELECTED TEAM
  // ========================================

  const activeTeamPlayers = activeTeam
    ? getActiveTeamPlayers(activeTeam.id)
    : [];

  const activeTeamArchivedPlayers = activeTeam
    ? getArchivedTeamPlayers(activeTeam.id)
    : [];

  // ========================================
  // DEVELOPMENT DEMO LOADER
  // ========================================

  function loadDemoPlayers(): void {
    if (!__DEV__) {
      return;
    }

    // Load missing global identities.

    setPlayerIdentities((previousIdentities) => {
      const existingIds = new Set(
        previousIdentities.map((player) => player.id),
      );

      const missingIdentities = demoPlayerIdentities
        .filter((player) => !existingIds.has(player.id))
        .map((player) => ({ ...player }));

      return [...previousIdentities, ...missingIdentities];
    });

    // Load missing team memberships.

    setPlayerMemberships((previousMemberships) => {
      const existingIds = new Set(
        previousMemberships.map((membership) => membership.id),
      );

      const missingMemberships = demoPlayerMemberships
        .filter((membership) => !existingIds.has(membership.id))
        .map((membership) => ({
          ...membership,
        }));

      return [...previousMemberships, ...missingMemberships];
    });
  }

  // ========================================
  // REGISTER A NEW PLAYER
  // ========================================

  function registerPlayer(
    input: CreatePlayerInput,
    createdBy: string,
  ): ManagedTeamPlayer {
    const team = getTeamById(input.teamId);

    if (!team) {
      throw new Error("The selected team does not exist.");
    }

    if (team.status !== "active") {
      throw new Error("Players cannot be registered to an archived team.");
    }

    if (!activeTeam || activeTeam.id !== team.id) {
      throw new Error("Select the correct team before registering a player.");
    }

    // Create the permanent global identity.

    const newIdentity = createPlayerIdentity(
      {
        firstName: input.firstName,
        lastName: input.lastName,
        dateOfBirth: input.dateOfBirth,
      },
      createdBy,
      playerIdentities,
    );

    // Create the initial team membership.

    const newMembership = createPlayerMembership(
      {
        playerId: newIdentity.id,
        teamId: team.id,
        season: team.season,
        shirtNumber: input.shirtNumber,
        preferredPosition: input.preferredPosition,
      },
      createdBy,
      playerMemberships,
      "active",
    );

    // Generate the combined record before saving.

    const combinedPlayer: ManagedTeamPlayer = {
      ...combinePlayerMembership(newIdentity, newMembership),
      status: "active",
    };

    // Save both independent records.

    setPlayerIdentities((previousIdentities) => [
      ...previousIdentities,
      newIdentity,
    ]);

    setPlayerMemberships((previousMemberships) => [
      ...previousMemberships,
      newMembership,
    ]);

    return combinedPlayer;
  }

  // ========================================
  // FIND GLOBAL PLAYER BY REGISTRATION NUMBER
  // ========================================

  function getPlayerByRegistrationNumber(
    registrationNumber: string,
  ): PlayerIdentity | null {
    return findPlayerByRegistrationNumber(registrationNumber, playerIdentities);
  }

  // ========================================
  // FIND PLAYER WITHIN SELECTED TEAM
  // ========================================

  function getPlayerById(playerId: string): ManagedTeamPlayer | null {
    if (!activeTeam) {
      return null;
    }

    return (
      getTeamPlayers(activeTeam.id).find((player) => player.id === playerId) ??
      null
    );
  }

  // ========================================
  // VALIDATE PLAYER MANAGEMENT ACCESS
  // ========================================

  // Temporary development-level checks.
  // Production authorisation will be enforced
  // through authenticated backend permissions.

  function requireActivePlayer(playerId: string): ManagedTeamPlayer {
    const player = getPlayerById(playerId);

    if (!player) {
      throw new Error(
        "The selected player does not belong to the current team.",
      );
    }

    if (player.status !== "active") {
      throw new Error(
        "Restore this player's membership before making changes.",
      );
    }

    return player;
  }

  // ========================================
  // UPDATE PLAYER DETAILS
  // ========================================

  function updatePlayer(playerId: string, input: UpdatePlayerInput): void {
    const player = requireActivePlayer(playerId);

    const identity = playerIdentities.find((item) => item.id === playerId);

    const membership = playerMemberships.find(
      (item) => item.id === player.membershipId,
    );

    if (!identity || !membership) {
      throw new Error("The player identity or membership could not be found.");
    }

    // Update global personal information.

    const updatedIdentity = updatePlayerIdentity(identity, {
      firstName: input.firstName,
      lastName: input.lastName,
      dateOfBirth: input.dateOfBirth,
    });

    // Update only the selected team's information.

    const updatedMembership = updatePlayerMembership(membership, {
      shirtNumber: input.shirtNumber,
      preferredPosition: input.preferredPosition,
    });

    // Both records have now passed validation.

    setPlayerIdentities((previousIdentities) =>
      previousIdentities.map((item) =>
        item.id === playerId ? updatedIdentity : item,
      ),
    );

    setPlayerMemberships((previousMemberships) =>
      previousMemberships.map((item) =>
        item.id === membership.id ? updatedMembership : item,
      ),
    );
  }

  // ========================================
  // UPDATE GLOBAL PLAYER PHOTOGRAPH
  // ========================================

  function updatePlayerPhoto(playerId: string, photoUri: string): void {
    requireActivePlayer(playerId);

    if (!photoUri.trim()) {
      throw new Error("A valid photograph must be selected.");
    }

    setPlayerIdentities((previousIdentities) =>
      previousIdentities.map((item) =>
        item.id === playerId
          ? {
              ...item,
              photoUri: photoUri.trim(),
            }
          : item,
      ),
    );
  }

  // ========================================
  // REMOVE GLOBAL PLAYER PHOTOGRAPH
  // ========================================

  function removePlayerPhoto(playerId: string): void {
    requireActivePlayer(playerId);

    setPlayerIdentities((previousIdentities) =>
      previousIdentities.map((item) =>
        item.id === playerId
          ? {
              ...item,
              photoUri: null,
            }
          : item,
      ),
    );
  }

  // ========================================
  // COUNT ACTIVE TEAM PLAYERS
  // ========================================

  function getTeamPlayerCount(teamId: string): number {
    return getActiveTeamPlayers(teamId).length;
  }

  // ========================================
  // COUNT UNIQUE ACTIVE CLUB PLAYERS
  // ========================================

  function getClubPlayerCount(clubId: string): number {
    const clubTeams = teams.filter(
      (team) => team.clubId === clubId && team.status === "active",
    );

    // Use a Set so players with multiple team
    // memberships are counted only once.

    const uniquePlayerIds = new Set<string>();

    clubTeams.forEach((team) => {
      getActiveTeamPlayers(team.id).forEach((player) => {
        uniquePlayerIds.add(player.id);
      });
    });

    return uniquePlayerIds.size;
  }

  // ========================================
  // PROVIDE PLAYER CONTEXT
  // ========================================

  return (
    <PlayerContext.Provider
      value={{
        players,
        playerIdentities,
        playerMemberships,
        activeTeamPlayers,
        activeTeamArchivedPlayers,
        registerPlayer,
        loadDemoPlayers,
        updatePlayer,
        updatePlayerPhoto,
        removePlayerPhoto,
        getPlayerByRegistrationNumber,
        getPlayerById,
        getTeamPlayers,
        getActiveTeamPlayers,
        getArchivedTeamPlayers,
        getTeamPlayerCount,
        getClubPlayerCount,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

// ==========================================
// PLAYER CONTEXT HOOK
// ==========================================

export function usePlayers() {
  const context = useContext(PlayerContext);

  if (context === undefined) {
    throw new Error("usePlayers must be used within a PlayerProvider.");
  }

  return context;
}
