import { demoPlayers } from "../constants/devDemoData";
// ==========================================
// MATCHVOTE PLAYER CONTEXT
// ==========================================

// This context provides centralised player
// management throughout the application.

import { createContext, useContext, useState, type ReactNode } from "react";

import type { CreatePlayerInput, Player, UpdatePlayerInput } from "../types";

import { createPlayer, updatePlayerDetails } from "../lib/players";

import { useClubs } from "./ClubContext";

// ==========================================
// CONTEXT INTERFACE
// ==========================================

interface PlayerContextType {
  // Development-only demo player loader.
  loadDemoPlayers: () => void;
  // Update an existing player's information.
  updatePlayer: (playerId: string, input: UpdatePlayerInput) => void;

  // Update an existing player's profile photograph.
  updatePlayerPhoto: (playerId: string, photoUri: string) => void;

  // Remove an existing player's profile photograph.
  removePlayerPhoto: (playerId: string) => void;
  players: Player[];

  activeTeamPlayers: Player[];
  activeTeamArchivedPlayers: Player[];

  registerPlayer: (input: CreatePlayerInput, createdBy: string) => Player;

  getPlayerById: (playerId: string) => Player | null;

  getTeamPlayers: (teamId: string) => Player[];

  getActiveTeamPlayers: (teamId: string) => Player[];

  getArchivedTeamPlayers: (teamId: string) => Player[];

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
// PLAYER PROVIDER
// ==========================================

export function PlayerProvider({ children }: PlayerProviderProps) {
  // Access existing clubs and teams.
  const { teams, activeTeam, getTeamById } = useClubs();

  // Temporary in-memory player storage.
  const [players, setPlayers] = useState<Player[]>([]);

  // ========================================
  // RETRIEVE ALL PLAYERS FOR A TEAM
  // ========================================

  function getTeamPlayers(teamId: string): Player[] {
    return players.filter((player) => player.teamId === teamId);
  }

  // ========================================
  // RETRIEVE ACTIVE PLAYERS
  // ========================================

  function getActiveTeamPlayers(teamId: string): Player[] {
    return players.filter(
      (player) => player.teamId === teamId && player.status === "active",
    );
  }

  // ========================================
  // RETRIEVE ARCHIVED PLAYERS
  // ========================================

  function getArchivedTeamPlayers(teamId: string): Player[] {
    return players.filter(
      (player) => player.teamId === teamId && player.status === "archived",
    );
  }

  // ========================================
  // CURRENTLY SELECTED TEAM PLAYERS
  // ========================================

  const activeTeamPlayers = activeTeam
    ? getActiveTeamPlayers(activeTeam.id)
    : [];

  const activeTeamArchivedPlayers = activeTeam
    ? getArchivedTeamPlayers(activeTeam.id)
    : [];

  // ========================================
  // REGISTER A NEW PLAYER
  // ========================================

  // ==========================================
  // DEVELOPMENT DEMO PLAYER LOADER
  // ==========================================

  function loadDemoPlayers(): void {
    // Prevent demo data from loading in production.

    if (!__DEV__) {
      return;
    }

    setPlayers((previousPlayers) => {
      // Retrieve all existing player references.

      const existingIds = new Set(previousPlayers.map((player) => player.id));

      // Only add demo players that do not
      // already exist.

      const missingPlayers = demoPlayers
        .filter((player) => !existingIds.has(player.id))
        .map((player) => ({ ...player }));

      // Preserve all existing player information.

      return [...previousPlayers, ...missingPlayers];
    });
  }

  function registerPlayer(input: CreatePlayerInput, createdBy: string): Player {
    const team = getTeamById(input.teamId);

    // Confirm the team exists.
    if (!team) {
      throw new Error("The selected team does not exist.");
    }

    // Prevent registration into archived teams.
    if (team.status !== "active") {
      throw new Error("Players cannot be registered to an archived team.");
    }

    // Prevent registration into a different team
    // from the one currently being managed.
    if (!activeTeam || activeTeam.id !== team.id) {
      throw new Error("Select the correct team before registering a player.");
    }

    // Create and validate the player record.
    const newPlayer = createPlayer(input, createdBy, players);

    // Add the new player to central storage.
    setPlayers((previousPlayers) => [...previousPlayers, newPlayer]);

    return newPlayer;
  }

  // ========================================
  // FIND PLAYER BY PERMANENT REFERENCE
  // ========================================

  // ==========================================
  // UPDATE EXISTING PLAYER
  // ==========================================

  function updatePlayer(playerId: string, input: UpdatePlayerInput): void {
    // Locate the existing player using their
    // permanent player reference.

    const player = getPlayerById(playerId);

    if (!player) {
      throw new Error("The selected player does not exist.");
    }

    // Ensure the player belongs to the
    // currently selected team.

    if (!activeTeam || player.teamId !== activeTeam.id) {
      throw new Error("This player does not belong to the selected team.");
    }

    // Validate and update the player's details.

    const updatedPlayer = updatePlayerDetails(player, input);

    // Replace only the selected player's record.
    // All other players remain unchanged.

    setPlayers((previousPlayers) =>
      previousPlayers.map((item) =>
        item.id === playerId ? updatedPlayer : item,
      ),
    );
  }
  // ==========================================
  // UPDATE PLAYER PROFILE PHOTOGRAPH
  // ==========================================

  function updatePlayerPhoto(playerId: string, photoUri: string): void {
    // Locate the player using their permanent ID.
    const player = getPlayerById(playerId);

    if (!player) {
      throw new Error("The selected player does not exist.");
    }

    // Ensure the player belongs to the selected team.
    if (!activeTeam || player.teamId !== activeTeam.id) {
      throw new Error("This player does not belong to the selected team.");
    }

    // Prevent changes to archived players.
    if (player.status !== "active") {
      throw new Error("Restore this player before updating their photograph.");
    }

    // Ensure a photograph URI has been supplied.
    if (!photoUri.trim()) {
      throw new Error("A valid photograph must be selected.");
    }

    // Update only the photograph.
    // Preserve all other player information.
    setPlayers((previousPlayers) =>
      previousPlayers.map((item) =>
        item.id === playerId ? { ...item, photoUri: photoUri.trim() } : item,
      ),
    );
  }

  // ==========================================
  // REMOVE PLAYER PROFILE PHOTOGRAPH
  // ==========================================

  function removePlayerPhoto(playerId: string): void {
    // Locate the player using their permanent ID.
    const player = getPlayerById(playerId);

    if (!player) {
      throw new Error("The selected player does not exist.");
    }

    // Ensure the player belongs to the selected team.
    if (!activeTeam || player.teamId !== activeTeam.id) {
      throw new Error("This player does not belong to the selected team.");
    }

    // Prevent changes to archived players.
    if (player.status !== "active") {
      throw new Error("Restore this player before removing their photograph.");
    }

    // Remove the photograph without deleting
    // or changing any other player information.
    setPlayers((previousPlayers) =>
      previousPlayers.map((item) =>
        item.id === playerId ? { ...item, photoUri: null } : item,
      ),
    );
  }

  function getPlayerById(playerId: string): Player | null {
    return players.find((player) => player.id === playerId) ?? null;
  }

  // ========================================
  // COUNT ACTIVE TEAM PLAYERS
  // ========================================

  function getTeamPlayerCount(teamId: string): number {
    return getActiveTeamPlayers(teamId).length;
  }

  // ========================================
  // COUNT ACTIVE CLUB PLAYERS
  // ========================================

  function getClubPlayerCount(clubId: string): number {
    // Identify active teams within the club.
    const clubTeamIds = new Set(
      teams
        .filter((team) => team.clubId === clubId && team.status === "active")
        .map((team) => team.id),
    );

    // Count active players belonging to those teams.
    return players.filter(
      (player) => clubTeamIds.has(player.teamId) && player.status === "active",
    ).length;
  }

  // ========================================
  // PROVIDE PLAYER CONTEXT
  // ========================================

  return (
    <PlayerContext.Provider
      value={{
        players,
        activeTeamPlayers,
        activeTeamArchivedPlayers,
        registerPlayer,
        loadDemoPlayers,
        updatePlayer,
        updatePlayerPhoto,
        removePlayerPhoto,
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
