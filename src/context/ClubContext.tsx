import { createContext, useContext, useState, type ReactNode } from "react";
import {
  DEMO_CLUB_ID,
  demoClub,
  demoTeams,
  demoVenues,
  demoTeamVenueSettings,
} from "../constants/devDemoData";

import type {
  CreateVenueInput,
  TeamVenueSettings,
  Venue,
} from "../types";

import {
  createVenue as createVenueRecord,
  getAvailableTeamVenues as getAvailableVenueRecords,
  getTeamHomeVenues as getHomeVenueRecords,
  getDefaultTeamVenue as getDefaultVenueRecord,
  validateTeamVenueSettings,
  validateVenueInput,
} from "../lib/venues";

import type { Club, Team, UpdateTeamInput } from "../types";

import {
  regenerateTeamJoiningCode,
  updateTeamDetails,
  updateTeamStatus,
} from "../lib/teams";

// ==========================================
// CONTEXT TYPES
// ==========================================

interface ClubContextType {
  activeClubVenues: Venue[];

  addVenue: (input: CreateVenueInput) => Venue;

  getAvailableTeamVenues: (teamId: string) => Venue[];

  getTeamHomeVenues: (teamId: string) => Venue[];

  getDefaultTeamVenue: (teamId: string) => Venue | null;

  updateTeamVenues: (
    teamId: string,
    homeVenueIds: string[],
    defaultVenueId: string | null,
  ) => void;

  // Development-only demo club loader.
  loadDemoClub: () => void;
  // Club information.
  clubs: Club[];
  activeClub: Club | null;

  // Team information.
  teams: Team[];
  activeClubTeams: Team[];
  independentTeams: Team[];

  // Currently selected team.
  activeTeamId: string | null;
  activeTeam: Team | null;

  // Club management functions.
  addClub: (club: Club, venueInputs?: CreateVenueInput[]) => void;
  editVenue: (id: string, input: CreateVenueInput) => void;
  archiveVenue: (id: string) => void;
  selectClub: (clubId: string) => void;
  clearActiveClub: () => void;

  // Team management functions.
  addTeam: (team: Team, homeIds?: string[], defaultId?: string | null) => void;
  getClubTeams: (clubId: string) => Team[];
  getTeamById: (teamId: string) => Team | null;

  // Team selection functions.
  selectTeam: (teamId: string) => void;
  clearActiveTeam: () => void;

  // Team settings functions.
  updateTeam: (teamId: string, input: UpdateTeamInput) => void;

  regenerateJoiningCode: (teamId: string) => string;

  archiveTeam: (teamId: string) => void;

  restoreTeam: (teamId: string) => void;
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

  const [venues, setVenues] = useState<Venue[]>([]);

  const [teamVenueSettings, setTeamVenueSettings] =
    useState<TeamVenueSettings[]>([]);

  // Store the currently selected club ID.
  const [activeClubId, setActiveClubId] = useState<string | null>(null);

  // Store the currently selected team ID.
  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);

  // ========================================
  // DERIVED CLUB DATA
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
  // DERIVED TEAM DATA
  // ========================================

  // Retrieve the selected team from our existing
  // team storage rather than duplicating its data.
  //
  // Only active teams belonging to the current
  // club can be selected for management.

  const activeTeam =
    teams.find(
      (team) =>
        team.id === activeTeamId &&
        team.clubId === activeClubId &&
        team.status === "active",
    ) ?? null;

  // ========================================
  // CLUB MANAGEMENT
  // ========================================

  // ==========================================
  // DEVELOPMENT DEMO CLUB LOADER
  // ==========================================

  function loadDemoClub(): void {
    // Prevent demo data from loading in production.

    if (!__DEV__) {
      return;
    }

    // Add the demo club only if it does not
    // already exist.

    setClubs((previousClubs) => {
      const clubExists = previousClubs.some((club) => club.id === DEMO_CLUB_ID);

      if (clubExists) {
        return previousClubs;
      }

      return [...previousClubs, { ...demoClub }];
    });

    // Add missing demo teams without overwriting
    // existing teams or their edited information.

    setTeams((previousTeams) => {
      const existingIds = new Set(previousTeams.map((team) => team.id));

      const missingTeams = demoTeams
        .filter((team) => !existingIds.has(team.id))
        .map((team) => ({ ...team }));

      return [...previousTeams, ...missingTeams];
    });

    // Clear the previously selected team.

    setActiveTeamId(null);

    // Automatically select the demo club.

    setVenues((previous) => [
      ...previous,
      ...demoVenues.filter(
        (venue) => !previous.some(
          (item) => item.id === venue.id,
        ),
      ),
    ]);

    setTeamVenueSettings((previous) => [
      ...previous,
      ...demoTeamVenueSettings
        .filter(
          (settings) => !previous.some(
            (item) => item.teamId === settings.teamId,
          ),
        )
        .map((settings) => ({
          ...settings,
          homeVenueIds: [...settings.homeVenueIds],
        })),
    ]);

    setActiveClubId(DEMO_CLUB_ID);
  }

  // Add a club and make it the active club.
  function addClub(club: Club, venueInputs: CreateVenueInput[] = []) {
    // Prevent duplicate club identifiers.
    if (clubs.some((item) => item.id === club.id)) {
      throw new Error("A club with this reference already exists.");
    }

    if (venueInputs.length && !__DEV__) throw new Error("Venue registration is development-only.");
    const newVenues: Venue[] = [];
    for (const input of venueInputs) {
      newVenues.push(createVenueRecord(input, club.id, null, club.createdBy, [...venues, ...newVenues]));
    }
    setVenues(previous => [...previous, ...newVenues]);
    setClubs((previousClubs) => [...previousClubs, club]);

    // Clear the previous team selection.
    setActiveTeamId(null);

    setActiveClubId(club.id);
  }

  // Switch between registered clubs.
  function selectClub(clubId: string) {
    const clubExists = clubs.some((club) => club.id === clubId);

    if (!clubExists) {
      return;
    }

    // Clear the team selection when switching clubs.
    if (clubId !== activeClubId) {
      setActiveTeamId(null);
    }

    setActiveClubId(clubId);
  }

  // Clear the current club and team selections
  // without deleting any registered information.
  function clearActiveClub() {
    setActiveTeamId(null);

    setActiveClubId(null);
  }

  // ========================================
  // TEAM MANAGEMENT
  // ========================================

  // Add a new team to our shared state.
  function addTeam(team: Team, homeIds: string[] = [], defaultId: string | null = null) {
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
    if ((homeIds.length || defaultId !== null) && (!__DEV__ || team.clubId !== activeClubId)) throw new Error("Venue assignment unavailable.");
    const settings = validateTeamVenueSettings(team, venues, homeIds, defaultId);
    setTeamVenueSettings(previous => [...previous, settings]);
    setTeams((previousTeams) => [...previousTeams, team]);
  }

  // Retrieve all teams belonging to a specific club.
  function getClubTeams(clubId: string): Team[] {
    return teams.filter((team) => team.clubId === clubId);
  }

  // Retrieve a specific team using its permanent ID.
  function getTeamById(teamId: string): Team | null {
    return teams.find((team) => team.id === teamId) ?? null;
  }

  // ========================================
  // TEAM ACCESS VALIDATION
  // ========================================

  // Shared validation used by our team management
  // functions.
  //
  // This prevents accidentally modifying a team
  // belonging to a different club.
  //
  // Real account permissions will be introduced
  // when authentication and Supabase are connected.

  // ========================================
  // VENUE MANAGEMENT
  // ========================================

  const activeClubVenues = activeClub
    ? venues.filter(
        (venue) =>
          venue.clubId === activeClub.id &&
          venue.status === "active",
      )
    : [];

  function addVenue(input: CreateVenueInput): Venue {
    if (!__DEV__) {
      throw new Error("Venue management is currently development-only.");
    }

    const clubId = activeClub?.id ?? null;

    const teamId =
      !clubId && activeTeam?.clubId === null
        ? activeTeam.id
        : null;

    if (!clubId && !teamId) {
      throw new Error("Select a club or independent team first.");
    }

    const venue = createVenueRecord(
      input,
      clubId,
      teamId,
      "demo-user",
      venues,
    );

    setVenues((previous) => [...previous, venue]);

    return venue;
  }

  function requireClubVenue(id: string): Venue {
    if (!__DEV__ || !activeClub) throw new Error("Select a club first.");
    const venue = venues.find(v => v.id === id && v.clubId === activeClub.id && v.status === "active");
    if (!venue) throw new Error("Venue not available to this club.");
    return venue;
  }
  function editVenue(id: string, input: CreateVenueInput): void {
    const venue = requireClubVenue(id);
    const details = validateVenueInput(input);
    if (venues.some(v => v.id !== id && v.clubId === venue.clubId && v.status === "active" && v.name.toLowerCase() === details.name.toLowerCase() && v.address.toLowerCase() === details.address.toLowerCase() && v.postcode === details.postcode)) throw new Error("This venue already exists.");
    setVenues(previous => previous.map(v => v.id === id ? {...v, ...details, updatedAt: new Date().toISOString()} : v));
  }
  function archiveVenue(id: string): void {
    requireClubVenue(id);
    setVenues(previous => previous.map(v => v.id === id ? {...v, status: "archived", updatedAt: new Date().toISOString()} : v));
    setTeamVenueSettings(previous => previous.map(item => ({...item, homeVenueIds: item.homeVenueIds.filter(v => v !== id), defaultVenueId: item.defaultVenueId === id ? null : item.defaultVenueId})));
  }
  function getAvailableTeamVenues(teamId: string): Venue[] {
    const team = requireCurrentClubTeam(teamId);

    return getAvailableVenueRecords(team, venues);
  }

  function getTeamHomeVenues(teamId: string): Venue[] {
    const team = requireCurrentClubTeam(teamId);

    return getHomeVenueRecords(
      team,
      venues,
      teamVenueSettings.find(
        (item) => item.teamId === teamId,
      ),
    );
  }

  function getDefaultTeamVenue(teamId: string): Venue | null {
    const team = requireCurrentClubTeam(teamId);

    return getDefaultVenueRecord(
      team,
      venues,
      teamVenueSettings.find(
        (item) => item.teamId === teamId,
      ),
    );
  }

  function updateTeamVenues(
    teamId: string,
    homeVenueIds: string[],
    defaultVenueId: string | null,
  ): void {
    if (!__DEV__) {
      throw new Error("Venue management is currently development-only.");
    }

    const team = requireCurrentClubTeam(teamId);

    const settings = validateTeamVenueSettings(
      team,
      venues,
      homeVenueIds,
      defaultVenueId,
    );

    setTeamVenueSettings((previous) => [
      ...previous.filter(
        (item) => item.teamId !== teamId,
      ),
      settings,
    ]);
  }

  function requireCurrentClubTeam(teamId: string): Team {
    const team = getTeamById(teamId);

    if (!team) {
      throw new Error("The selected team does not exist.");
    }

    if (team.clubId !== activeClubId) {
      throw new Error("This team does not belong to the current club.");
    }

    return team;
  }

  // ========================================
  // TEAM SELECTION
  // ========================================

  // Select an individual team for management.
  function selectTeam(teamId: string) {
    const team = requireCurrentClubTeam(teamId);

    // Prevent archived teams from being selected
    // for active team management.
    if (team.status !== "active") {
      throw new Error("This team is archived and cannot be selected.");
    }

    setActiveTeamId(team.id);
  }

  // Clear the team selection without deleting
  // the team or changing the selected club.
  function clearActiveTeam() {
    setActiveTeamId(null);
  }

  // ========================================
  // UPDATE TEAM DETAILS
  // ========================================

  // Save changes to an existing team's details.
  function updateTeam(teamId: string, input: UpdateTeamInput) {
    // Validate the selected team.
    const team = requireCurrentClubTeam(teamId);

    // Reuse our existing validation and
    // team update functions.
    const updatedTeam = updateTeamDetails(team, input);

    // Replace only the matching team.
    // All other teams remain unchanged.
    setTeams((previousTeams) =>
      previousTeams.map((item) =>
        item.id === teamId
          ? {
              ...item,
              name: updatedTeam.name,
              ageGroup: updatedTeam.ageGroup,
            }
          : item,
      ),
    );
  }

  // ========================================
  // REGENERATE JOINING CODE
  // ========================================

  // Generate a replacement joining code
  // for an existing team.
  function regenerateJoiningCode(teamId: string): string {
    const team = requireCurrentClubTeam(teamId);

    // Generate a code that is not currently
    // assigned to another registered team.
    const updatedTeam = regenerateTeamJoiningCode(team, teams);

    // Update only the selected team's joining code.
    setTeams((previousTeams) =>
      previousTeams.map((item) =>
        item.id === teamId
          ? {
              ...item,
              joiningCode: updatedTeam.joiningCode,
            }
          : item,
      ),
    );

    // Return the new code so the settings screen
    // can display a confirmation message.
    return updatedTeam.joiningCode;
  }

  // ========================================
  // ARCHIVE TEAM
  // ========================================

  // Archive a team without deleting its information.
  function archiveTeam(teamId: string) {
    const team = requireCurrentClubTeam(teamId);

    // Prevent a team from being archived twice.
    if (team.status === "archived") {
      throw new Error("This team is already archived.");
    }

    // Update the team's status while preserving
    // its permanent identity and other information.
    setTeams((previousTeams) =>
      previousTeams.map((item) =>
        item.id === teamId ? updateTeamStatus(item, "archived") : item,
      ),
    );

    // Clear the selection if we have archived
    // the currently selected team.
    if (activeTeamId === teamId) {
      setActiveTeamId(null);
    }
  }

  // ========================================
  // RESTORE TEAM
  // ========================================

  // Restore an archived team to active status.
  function restoreTeam(teamId: string) {
    const team = requireCurrentClubTeam(teamId);

    // Prevent an active team from being restored.
    if (team.status === "active") {
      throw new Error("This team is already active.");
    }

    // Restore the team without creating
    // a duplicate or changing its reference.
    setTeams((previousTeams) =>
      previousTeams.map((item) =>
        item.id === teamId ? updateTeamStatus(item, "active") : item,
      ),
    );

    // The restored team can now be selected
    // again from the club dashboard.
  }

  // ========================================
  // PROVIDE SHARED DATA
  // ========================================

  return (
    <ClubContext.Provider
      value={{
        // Venue information and management.
        activeClubVenues,
        addVenue,
        editVenue,
        archiveVenue,
        getAvailableTeamVenues,
        getTeamHomeVenues,
        getDefaultTeamVenue,
        updateTeamVenues,

        // Club information.
        clubs,
        activeClub,

        // Team information.
        teams,
        activeClubTeams,
        independentTeams,

        // Currently selected team.
        activeTeamId: activeTeam?.id ?? null,
        activeTeam,

        // Club management functions.
        addClub,
        loadDemoClub,
        selectClub,
        clearActiveClub,

        // Team management functions.
        addTeam,
        getClubTeams,
        getTeamById,

        // Team selection functions.
        selectTeam,
        clearActiveTeam,

        // Team settings functions.
        updateTeam,
        regenerateJoiningCode,
        archiveTeam,
        restoreTeam,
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
