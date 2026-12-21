import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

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

import { demoPlayerMemberships } from "../constants/devDemoData";

import { useClubs } from "./ClubContext";
import { usePlayerAccounts } from "./PlayerAccountContext";
import { usePlayers } from "./PlayerContext";

// ==========================================
// FIXTURE CONTEXT TYPES
// ==========================================

interface FixtureContextValue {
  activeTeamFixtures: Fixture[];
  remindAvailability: (fixtureIds: string[]) => number;
  lastAvailabilityReminder: (fixtureId: string) => string | undefined;
  getAvailabilityReminders: () => { fixtureId: string; title: string; players: string[]; sentAt: string }[];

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
  const { activeTeam, getTeamById, teams } = useClubs();

  const { playerIdentities, getActiveTeamPlayers } = usePlayers();

  const {
    activePlayerAccount,
    requireActiveAccountAuthority,
    getActiveAccountPlayers,
  } = usePlayerAccounts();

  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [reminders, setReminders] = useState<{fixtureId: string; membershipId: string; version: number; sentAt: string}[]>([]);

  // Seed fictional fixtures only for the existing development demo teams.
  // Stable IDs prevent duplication, including after a fixture is removed.
  useEffect(() => {
    if (!__DEV__) return;

    const demoTeamIds = new Set(demoPlayerMemberships.map((item) => item.teamId));
    const opponents: Record<string, string[]> = {
      rockets: ["Greggs FC", "Barnsley Juniors", "Wombwell Town"],
      titans: ["Sheffield Juniors", "Dearne Valley FC", "Hoyland FC"],
      eagles: ["Wath Juniors", "Elsecar FC", "Millmoor Juniors"],
    };
    const today = new Date();
    setFixtures((previous) => {
      const next = [...previous];
      for (const team of teams) {
        if (team.status !== "active" || !demoTeamIds.has(team.id)) continue;
        const names = opponents[team.name.trim().toLowerCase()];
        if (!names) continue;
        names.forEach((opposition, index) => {
          const id = `MVF-DEMO-${team.id}-${team.season}-${index + 1}`;
          if (next.some((fixture) => fixture.id === id)) return;
          const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index * 7, 12);
          const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
          const input: CreateFixtureInput = {
            teamId: team.id,
            season: team.season,
            opposition,
            fixtureType: team.name.toLowerCase() === "titans" && index === 1 || team.name.toLowerCase() === "eagles" && index === 2 ? "friendly" : team.name.toLowerCase() === "rockets" && index === 2 || team.name.toLowerCase() === "eagles" && index === 1 ? "cup" : "league",
            location: index === 1 ? "away" : "home",
            date,
            startTime: "10:30",
            arrivalTime: "10:00",
            endTime: "11:45",
            timeZone: "Europe/London",
            venue: index === 1 ? "Demo Away Ground" : "Demo Home Ground",
            address: "",
            postcode: "",
            pitchInformation: "Demo pitch 1",
            kitRequirements: "",
            notes: "Fictional development test fixture.",
          };
          if (next.some((fixture) => fixture.teamId === team.id && fixture.season === team.season && fixture.date === date && fixture.startTime === input.startTime && fixture.opposition.toLowerCase() === opposition.toLowerCase())) return;
          next.push({ ...createFixtureRecord(input, "demo-user", next), id });
        });
      }
      return next.length === previous.length ? previous : next;
    });
  }, [teams]);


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

  function remindAvailability(fixtureIds: string[]): number {
    const sentAt = new Date().toISOString();
    const next = [...new Set(fixtureIds)].flatMap(id => {
      const fixture = requireFixture(id);
      requireFixtureManagement(fixture.teamId, fixture.season);
      if (fixture.status !== "scheduled") return [];
      return getFixturePlayers(id).filter(p => p.status === "awaiting_response").map(p => ({fixtureId: id, membershipId: p.player.membershipId, version: fixture.scheduleVersion, sentAt}));
    });
    setReminders(previous => [...previous.filter(r => !next.some(n => n.fixtureId === r.fixtureId && n.membershipId === r.membershipId)), ...next]);
    return next.length;
  }
  function lastAvailabilityReminder(fixtureId: string) {
    const fixture = getFixtureById(fixtureId);
    if (!fixture || activePlayerAccount) return undefined;
    return reminders.filter(r => r.fixtureId === fixtureId && r.version === fixture.scheduleVersion).map(r => r.sentAt).sort().pop();
  }
  function getAvailabilityReminders() {
    return getAccountFixtures().filter(f => f.status === "scheduled").flatMap(f => {
      const pending = getAccountFixturePlayers(f.id).filter(p => p.status === "awaiting_response");
      const matching = reminders.filter(r => r.fixtureId === f.id && r.version === f.scheduleVersion && pending.some(p => p.player.membershipId === r.membershipId));
      if (!matching.length) return [];
      return [{fixtureId: f.id, title: f.title, players: pending.filter(p => matching.some(r => r.membershipId === p.player.membershipId)).map(p => `${p.player.firstName} ${p.player.lastName}`), sentAt: matching.map(r => r.sentAt).sort().pop()!}];
    });
  }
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
        remindAvailability, lastAvailabilityReminder, getAvailabilityReminders,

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
