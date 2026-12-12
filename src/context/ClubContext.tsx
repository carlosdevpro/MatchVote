import { createContext, useContext, useState, type ReactNode } from "react";

import type { Club, Team } from "../types";

// ==========================================
// CONTEXT TYPES
// ==========================================

// Define the information and functions available
// throughout our application.
interface ClubContextType {
  // Club information.
  clubs: Club[];
  activeClub: Club | null;

  // Team information.
  teams: Team[];
  activeClubTeams: Team[];
  independentTeams: Team[];

  // Club management functions.
  addClub: (club: Club) => void;
  selectClub: (clubId: string) => void;
  clearActiveClub: () => void;

  // Team management functions.
  addTeam: (team: Team) => void;
  getClubTeams: (clubId: string) => Team[];
}

// Properties required by our provider.
interface ClubProviderProps {
  children: ReactNode;
}

// ==========================================
// CREATE CONTEXT
// ==========================================

const ClubContext = createContext<ClubContextType | undefined>(undefined);

// ==========================================
// CLUB PROVIDER
// ==========================================

export function ClubProvider({ children }: ClubProviderProps) {
  // Store all registered clubs.
  const [clubs, setClubs] = useState<Club[]>([]);

  // Store all registered teams.
  const [teams, setTeams] = useState<Team[]>([]);

  // Store the currently selected club ID.
  const [activeClubId, setActiveClubId] = useState<string | null>(null);

  // ========================================
  // DERIVED DATA
  // ========================================

  // Find the currently selected club.
  const activeClub = clubs.find((club) => club.id === activeClubId) ?? null;

  // Find all teams belonging to the active club.
  const activeClubTeams = activeClub
    ? teams.filter((team) => team.clubId === activeClub.id)
    : [];

  // Find teams that are not associated with a club.
  const independentTeams = teams.filter((team) => team.clubId === null);

  // ========================================
  // CLUB MANAGEMENT
  // ========================================

  // Add a club and make it the active club.
  function addClub(club: Club) {
    // Prevent duplicate club identifiers.
    if (clubs.some((item) => item.id === club.id)) {
      throw new Error("A club with this reference already exists.");
    }

    setClubs((previousClubs) => [...previousClubs, club]);

    setActiveClubId(club.id);
  }

  // Switch between registered clubs.
  function selectClub(clubId: string) {
    const clubExists = clubs.some((club) => club.id === clubId);

    if (clubExists) {
      setActiveClubId(clubId);
    }
  }

  // Clear the current selection without
  // deleting any clubs or teams.
  function clearActiveClub() {
    setActiveClubId(null);
  }

  // ========================================
  // TEAM MANAGEMENT
  // ========================================

  // Add a new team to our shared state.
  function addTeam(team: Team) {
    // Ensure the associated club exists.
    // Independent teams do not require a club.
    if (
      team.clubId !== null &&
      !clubs.some((club) => club.id === team.clubId)
    ) {
      throw new Error("The selected club does not exist.");
    }

    // Prevent duplicate team identifiers.
    if (teams.some((item) => item.id === team.id)) {
      throw new Error("A team with this reference already exists.");
    }

    // Prevent duplicate joining codes.
    if (teams.some((item) => item.joiningCode === team.joiningCode)) {
      throw new Error("This joining code is already in use.");
    }

    // Add the new team without removing existing teams.
    setTeams((previousTeams) => [...previousTeams, team]);
  }

  // Retrieve all teams belonging to a specific club.
  function getClubTeams(clubId: string): Team[] {
    return teams.filter((team) => team.clubId === clubId);
  }

  // ========================================
  // PROVIDE SHARED DATA
  // ========================================

  return (
    <ClubContext.Provider
      value={{
        // Club information.
        clubs,
        activeClub,

        // Team information.
        teams,
        activeClubTeams,
        independentTeams,

        // Club management functions.
        addClub,
        selectClub,
        clearActiveClub,

        // Team management functions.
        addTeam,
        getClubTeams,
      }}
    >
      {children}
    </ClubContext.Provider>
  );
}

// ==========================================
// CUSTOM HOOK
// ==========================================

// Allow screens to access our shared information.
export function useClubs() {
  const context = useContext(ClubContext);

  // Prevent the hook being used outside our provider.
  if (context === undefined) {
    throw new Error("useClubs must be used within a ClubProvider.");
  }

  return context;
}
