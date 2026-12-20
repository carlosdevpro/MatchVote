import { createContext, useContext, useState, type ReactNode } from "react";

import type {
  CalendarEventStatus,
  CreateFixtureInput,
  Fixture,
  FixtureAvailability,
  FixtureAvailabilityPlayer,
  FixtureAvailabilitySummary,
  UpdateFixtureAvailabilityInput,
} from "../types";

import {
  createFixture as createFixtureRecord,
  findFixtureById,
  getTeamFixtures as getTeamFixtureRecords,
  updateFixture as updateFixtureRecord,
  updateFixtureStatus as updateFixtureStatusRecord,
} from "../lib/fixtures";

import {
  getFixtureAvailabilityPlayers,
  getFixtureAvailabilitySummary,
  saveFixtureAvailability,
} from "../lib/availability";

import { useClubs } from "./ClubContext";
import { usePlayerAccounts } from "./PlayerAccountContext";
import { usePlayers } from "./PlayerContext";

// ==========================================
// FIXTURE CONTEXT TYPES
// ==========================================

interface FixtureContextValue {
  activeTeamFixtures: Fixture[];

  createFixture: (input: CreateFixtureInput) => Fixture;

  updateFixture: (fixtureId: string, input: CreateFixtureInput) => Fixture;

  updateFixtureStatus: (
    fixtureId: string,
    status: CalendarEventStatus,
  ) => Fixture;

  getFixtureById: (fixtureId: string) => Fixture | null;

  getTeamFixtures: (teamId: string) => Fixture[];

  getAccountFixtures: () => Fixture[];

  getFixturePlayers: (fixtureId: string) => FixtureAvailabilityPlayer[];

  getFixtureSummary: (fixtureId: string) => FixtureAvailabilitySummary;

  getAccountFixturePlayers: (fixtureId: string) => FixtureAvailabilityPlayer[];

  submitAvailability: (
    input: UpdateFixtureAvailabilityInput,
  ) => FixtureAvailability;
}

// ==========================================
// CREATE CONTEXT
// ==========================================

const FixtureContext = createContext<FixtureContextValue | null>(null);

// ==========================================
// FIXTURE PROVIDER
// ==========================================

export function FixtureProvider({ children }: { children: ReactNode }) {
  const { activeTeam, getTeamById } = useClubs();

  const { playerIdentities, getActiveTeamPlayers } = usePlayers();

  const {
    activePlayerAccount,
    requireActiveAccountAuthority,
    getActiveAccountPlayers,
  } = usePlayerAccounts();

  const [fixtures, setFixtures] = useState<Fixture[]>([]);

  const [availabilityResponses, setAvailabilityResponses] = useState<
    FixtureAvailability[]
  >([]);

  // ========================================
  // DEMO CLUB MANAGEMENT AUTHORITY
  // ========================================

  function requireFixtureManagement(teamId: string, season: string): void {
    if (!__DEV__) {
      throw new Error(
        "Fixture management is currently available in development mode only.",
      );
    }

    if (activePlayerAccount) {
      throw new Error("Player accounts cannot manage team fixtures.");
    }

    if (!activeTeam || activeTeam.status !== "active") {
      throw new Error("Select a valid active team.");
    }

    if (activeTeam.id !== teamId || activeTeam.season !== season) {
      throw new Error("Select the correct team and season.");
    }
  }

  // ========================================
  // INTERNAL FIXTURE LOOKUP
  // ========================================

  function requireFixture(fixtureId: string): Fixture {
    const fixture = findFixtureById(fixtureId, fixtures);

    if (!fixture) {
      throw new Error("The selected fixture could not be found.");
    }

    return fixture;
  }

  // ========================================
  // ACCOUNT PLAYER ACCESS
  // ========================================

  function getAccountPlayerIds(): Set<string> {
    return new Set(
      getActiveAccountPlayers(playerIdentities).map((player) => player.id),
    );
  }

  function accountCanViewFixture(fixture: Fixture): boolean {
    if (!activePlayerAccount || fixture.status === "removed") {
      return false;
    }

    const team = getTeamById(fixture.teamId);

    if (!team || team.status !== "active" || team.season !== fixture.season) {
      return false;
    }

    const playerIds = getAccountPlayerIds();

    return getActiveTeamPlayers(fixture.teamId).some(
      (player) => player.season === fixture.season && playerIds.has(player.id),
    );
  }

  // ========================================
  // GET FIXTURE BY ID
  // ========================================

  function getFixtureById(fixtureId: string): Fixture | null {
    const fixture = findFixtureById(fixtureId, fixtures);

    if (!fixture || fixture.status === "removed") {
      return null;
    }

    if (activePlayerAccount) {
      return accountCanViewFixture(fixture) ? fixture : null;
    }

    if (
      !__DEV__ ||
      !activeTeam ||
      activeTeam.id !== fixture.teamId ||
      activeTeam.season !== fixture.season
    ) {
      return null;
    }

    return fixture;
  }

  // ========================================
  // GET TEAM FIXTURES
  // ========================================

  function getTeamFixtures(teamId: string): Fixture[] {
    const team = getTeamById(teamId);

    if (!team || !__DEV__ || activePlayerAccount || activeTeam?.id !== teamId) {
      return [];
    }

    return getTeamFixtureRecords(team.id, team.season, fixtures);
  }

  const activeTeamFixtures = activeTeam ? getTeamFixtures(activeTeam.id) : [];

  // ========================================
  // CREATE FIXTURE
  // ========================================

  function createFixture(input: CreateFixtureInput): Fixture {
    requireFixtureManagement(input.teamId, input.season);

    const fixture = createFixtureRecord(input, "demo-user", fixtures);

    setFixtures((previousFixtures) => [...previousFixtures, fixture]);

    return fixture;
  }

  // ========================================
  // UPDATE FIXTURE
  // ========================================

  function updateFixture(
    fixtureId: string,
    input: CreateFixtureInput,
  ): Fixture {
    const fixture = requireFixture(fixtureId);

    requireFixtureManagement(fixture.teamId, fixture.season);

    const updatedFixture = updateFixtureRecord(
      fixture,
      input,
      "demo-user",
      fixtures,
    );

    setFixtures((previousFixtures) =>
      previousFixtures.map((item) =>
        item.id === fixtureId ? updatedFixture : item,
      ),
    );

    return updatedFixture;
  }

  // ========================================
  // UPDATE FIXTURE STATUS
  // ========================================

  function updateFixtureStatus(
    fixtureId: string,
    status: CalendarEventStatus,
  ): Fixture {
    const fixture = requireFixture(fixtureId);

    requireFixtureManagement(fixture.teamId, fixture.season);

    const updatedFixture = updateFixtureStatusRecord(
      fixture,
      status,
      "demo-user",
    );

    setFixtures((previousFixtures) =>
      previousFixtures.map((item) =>
        item.id === fixtureId ? updatedFixture : item,
      ),
    );

    return updatedFixture;
  }

  // ========================================
  // GET MANAGER AVAILABILITY LIST
  // ========================================

  function getFixturePlayers(fixtureId: string): FixtureAvailabilityPlayer[] {
    const fixture = requireFixture(fixtureId);

    requireFixtureManagement(fixture.teamId, fixture.season);

    return getFixtureAvailabilityPlayers(
      fixture,
      getActiveTeamPlayers(fixture.teamId),
      availabilityResponses,
    );
  }

  // ========================================
  // GET MANAGER AVAILABILITY TOTALS
  // ========================================

  function getFixtureSummary(fixtureId: string): FixtureAvailabilitySummary {
    const fixture = requireFixture(fixtureId);

    requireFixtureManagement(fixture.teamId, fixture.season);

    return getFixtureAvailabilitySummary(
      fixture,
      getActiveTeamPlayers(fixture.teamId),
      availabilityResponses,
    );
  }

  // ========================================
  // GET PARENT / PLAYER FIXTURES
  // ========================================

  function getAccountFixtures(): Fixture[] {
    if (!activePlayerAccount) {
      return [];
    }

    return fixtures
      .filter(accountCanViewFixture)
      .sort((first, second) =>
        `${first.date}T${first.startTime}`.localeCompare(
          `${second.date}T${second.startTime}`,
        ),
      );
  }

  // ========================================
  // GET ACCOUNT AVAILABILITY PLAYERS
  // ========================================

  function getAccountFixturePlayers(
    fixtureId: string,
  ): FixtureAvailabilityPlayer[] {
    const fixture = requireFixture(fixtureId);

    if (!accountCanViewFixture(fixture)) {
      return [];
    }

    const playerIds = getAccountPlayerIds();

    return getFixtureAvailabilityPlayers(
      fixture,
      getActiveTeamPlayers(fixture.teamId),
      availabilityResponses,
    ).filter((item) => playerIds.has(item.player.id));
  }

  // ========================================
  // SUBMIT PLAYER AVAILABILITY
  // ========================================

  function submitAvailability(
    input: UpdateFixtureAvailabilityInput,
  ): FixtureAvailability {
    if (!__DEV__) {
      throw new Error(
        "Availability is currently available in development mode only.",
      );
    }

    if (!activePlayerAccount) {
      throw new Error("Select an authorised player account.");
    }

    const fixture = requireFixture(input.fixtureId);

    if (!accountCanViewFixture(fixture)) {
      throw new Error("This account cannot access the selected fixture.");
    }

    const player = getActiveTeamPlayers(fixture.teamId).find(
      (item) => item.membershipId === input.membershipId,
    );

    if (!player) {
      throw new Error("The selected team membership is unavailable.");
    }

    requireActiveAccountAuthority(player.id, playerIdentities);

    const response = saveFixtureAvailability(
      input,
      fixture,
      player,
      activePlayerAccount.id,
      availabilityResponses,
    );

    setAvailabilityResponses((previousResponses) => [
      ...previousResponses.filter(
        (item) =>
          !(
            item.fixtureId === response.fixtureId &&
            item.membershipId === response.membershipId
          ),
      ),
      response,
    ]);

    return response;
  }

  // ========================================
  // CONTEXT PROVIDER
  // ========================================

  return (
    <FixtureContext.Provider
      value={{
        activeTeamFixtures,

        createFixture,
        updateFixture,
        updateFixtureStatus,

        getFixtureById,
        getTeamFixtures,
        getAccountFixtures,

        getFixturePlayers,
        getFixtureSummary,
        getAccountFixturePlayers,

        submitAvailability,
      }}
    >
      {children}
    </FixtureContext.Provider>
  );
}

// ==========================================
// USE FIXTURES HOOK
// ==========================================

export function useFixtures(): FixtureContextValue {
  const context = useContext(FixtureContext);

  if (!context) {
    throw new Error("useFixtures must be used within a FixtureProvider.");
  }

  return context;
}
