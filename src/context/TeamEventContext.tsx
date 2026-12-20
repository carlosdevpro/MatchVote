import { createContext, useContext, useState, type ReactNode } from "react";

import { useClubs } from "./ClubContext";
import { usePlayerAccounts } from "./PlayerAccountContext";
import { usePlayers } from "./PlayerContext";

import {
  createRecurringTeamEvents,
  getFutureSeriesEvents,
  getTeamEvents as getTeamEventRecords,
  updateTeamEvent as updateEventRecord,
  updateTeamEventStatus as updateEventStatusRecord,
} from "../lib/teamEvents";

import {
  getEventAvailabilityPlayers,
  getEventAvailabilitySummary,
  saveEventAvailability,
  type TeamEventAvailabilityPlayer,
} from "../lib/teamEventAvailability";

import type {
  CalendarEventStatus,
  CreateTeamEventInput,
  FixtureAvailabilitySummary,
  TeamEvent,
  TeamEventAvailability,
  TeamEventEditScope,
  TeamEventRecurrence,
  UpdateTeamEventAvailabilityInput,
} from "../types";

// ==========================================
// TEAM EVENT CONTEXT TYPES
// ==========================================

interface TeamEventContextValue {
  activeTeamEvents: TeamEvent[];

  createEvents: (
    input: CreateTeamEventInput,
    recurrence: TeamEventRecurrence,
  ) => TeamEvent[];

  getEventById: (eventId: string) => TeamEvent | null;

  getTeamEvents: (teamId: string) => TeamEvent[];

  updateEvent: (eventId: string, input: CreateTeamEventInput) => TeamEvent;

  updateEventStatus: (
    eventId: string,
    status: CalendarEventStatus,
    scope?: TeamEventEditScope,
  ) => void;

  getAccountEvents: () => TeamEvent[];

  getEventPlayers: (eventId: string) => TeamEventAvailabilityPlayer[];

  getEventSummary: (eventId: string) => FixtureAvailabilitySummary;

  getAccountEventPlayers: (eventId: string) => TeamEventAvailabilityPlayer[];

  submitEventAvailability: (
    input: UpdateTeamEventAvailabilityInput,
  ) => TeamEventAvailability;
}

// ==========================================
// CREATE CONTEXT
// ==========================================

const TeamEventContext = createContext<TeamEventContextValue | null>(null);

// ==========================================
// TEAM EVENT PROVIDER
// ==========================================

export function TeamEventProvider({ children }: { children: ReactNode }) {
  const { activeTeam, getTeamById, getAvailableTeamVenues } = useClubs();

  const { playerIdentities, getActiveTeamPlayers } = usePlayers();

  const {
    activePlayerAccount,
    requireActiveAccountAuthority,
    getActiveAccountPlayers,
  } = usePlayerAccounts();

  const [events, setEvents] = useState<TeamEvent[]>([]);

  const [availabilityResponses, setAvailabilityResponses] = useState<
    TeamEventAvailability[]
  >([]);

  const userId = "demo-user-001";

  // ========================================
  // MANAGEMENT AUTHORITY
  // ========================================

  function requireEventManagement(teamId: string, season: string): void {
    if (!__DEV__) {
      throw new Error(
        "Event management is currently available in development mode only.",
      );
    }

    if (activePlayerAccount) {
      throw new Error("Player accounts cannot manage team events.");
    }

    if (!activeTeam || activeTeam.status !== "active") {
      throw new Error("Select a valid active team.");
    }

    if (activeTeam.id !== teamId || activeTeam.season !== season) {
      throw new Error("Select the correct team and season.");
    }
  }

  // ========================================
  // VALIDATE EVENT VENUE
  // ========================================

  function validateEventVenue(
    input: CreateTeamEventInput,
    existingEvent?: TeamEvent,
  ): void {
    if (!input.venueId) {
      return;
    }

    if (
      existingEvent &&
      existingEvent.venueId === input.venueId &&
      existingEvent.venue === input.venue &&
      existingEvent.address === input.address &&
      existingEvent.postcode === input.postcode &&
      existingEvent.pitchInformation === input.pitchInformation &&
      existingEvent.accessInstructions === input.accessInstructions
    ) {
      return;
    }

    const venue = getAvailableTeamVenues(input.teamId).find(
      (item) => item.id === input.venueId,
    );

    if (!venue) {
      throw new Error("The selected venue is unavailable for this team.");
    }
  }

  // ========================================
  // INTERNAL EVENT LOOKUP
  // ========================================

  function requireEvent(eventId: string): TeamEvent {
    const event = events.find(
      (item) => item.id === eventId && item.status !== "removed",
    );

    if (!event) {
      throw new Error("The selected event could not be found.");
    }

    return event;
  }

  // ========================================
  // ACCOUNT PLAYER ACCESS
  // ========================================

  function getAccountPlayerIds(): Set<string> {
    return new Set(
      getActiveAccountPlayers(playerIdentities).map((player) => player.id),
    );
  }

  function accountCanViewEvent(event: TeamEvent): boolean {
    if (!__DEV__ || !activePlayerAccount || event.status === "removed") {
      return false;
    }

    const team = getTeamById(event.teamId);

    if (!team || team.status !== "active" || team.season !== event.season) {
      return false;
    }

    const playerIds = getAccountPlayerIds();

    return getActiveTeamPlayers(event.teamId).some(
      (player) => player.season === event.season && playerIds.has(player.id),
    );
  }

  // ========================================
  // GET EVENT BY ID
  // ========================================

  function getEventById(eventId: string): TeamEvent | null {
    const event = events.find(
      (item) => item.id === eventId && item.status !== "removed",
    );

    if (!event) {
      return null;
    }

    if (activePlayerAccount) {
      return accountCanViewEvent(event) ? event : null;
    }

    if (
      !__DEV__ ||
      !activeTeam ||
      activeTeam.status !== "active" ||
      activeTeam.id !== event.teamId ||
      activeTeam.season !== event.season
    ) {
      return null;
    }

    return event;
  }

  // ========================================
  // GET TEAM EVENTS
  // ========================================

  function getTeamEvents(teamId: string): TeamEvent[] {
    if (
      !__DEV__ ||
      activePlayerAccount ||
      !activeTeam ||
      activeTeam.status !== "active" ||
      activeTeam.id !== teamId
    ) {
      return [];
    }

    return getTeamEventRecords(activeTeam.id, activeTeam.season, events);
  }

  const activeTeamEvents = activeTeam ? getTeamEvents(activeTeam.id) : [];

  // ========================================
  // CREATE EVENTS
  // ========================================

  function createEvents(
    input: CreateTeamEventInput,
    recurrence: TeamEventRecurrence,
  ): TeamEvent[] {
    requireEventManagement(input.teamId, input.season);

    validateEventVenue(input);

    const createdEvents = createRecurringTeamEvents(
      input,
      recurrence,
      userId,
      events,
    );

    setEvents((previousEvents) => [...previousEvents, ...createdEvents]);

    return createdEvents;
  }

  // ========================================
  // UPDATE EVENT
  // ========================================

  function updateEvent(
    eventId: string,
    input: CreateTeamEventInput,
  ): TeamEvent {
    const event = requireEvent(eventId);

    requireEventManagement(event.teamId, event.season);

    requireEventManagement(input.teamId, input.season);

    validateEventVenue(input, event);

    const updatedEvent = updateEventRecord(event, input, userId, events);

    setEvents((previousEvents) =>
      previousEvents.map((item) => (item.id === eventId ? updatedEvent : item)),
    );

    return updatedEvent;
  }

  // ========================================
  // UPDATE EVENT STATUS
  // ========================================

  function updateEventStatus(
    eventId: string,
    status: CalendarEventStatus,
    scope: TeamEventEditScope = "single",
  ): void {
    const event = requireEvent(eventId);

    requireEventManagement(event.teamId, event.season);

    if (scope !== "single" && scope !== "this_and_future") {
      throw new Error("Select a valid event update scope.");
    }

    let targetEvents: TeamEvent[] = [event];

    if (scope === "this_and_future") {
      if (!event.seriesId) {
        throw new Error("This event is not part of a recurring series.");
      }

      if (status !== "cancelled") {
        throw new Error("Only cancellation supports future recurring events.");
      }

      targetEvents = getFutureSeriesEvents(event, events);

      if (!targetEvents.some((item) => item.id === eventId)) {
        throw new Error("The selected event cannot be cancelled.");
      }
    }

    const updatedEvents = targetEvents.map((item) => {
      requireEventManagement(item.teamId, item.season);

      return updateEventStatusRecord(item, status, userId);
    });

    const updatedEventMap = new Map(
      updatedEvents.map((item) => [item.id, item] as const),
    );

    setEvents((previousEvents) =>
      previousEvents.map((item) => updatedEventMap.get(item.id) ?? item),
    );
  }

  // ========================================
  // MANAGER AVAILABILITY LIST
  // ========================================

  function getEventPlayers(eventId: string): TeamEventAvailabilityPlayer[] {
    const event = requireEvent(eventId);

    requireEventManagement(event.teamId, event.season);

    return getEventAvailabilityPlayers(
      event,
      getActiveTeamPlayers(event.teamId),
      availabilityResponses,
    );
  }

  // ========================================
  // MANAGER AVAILABILITY TOTALS
  // ========================================

  function getEventSummary(eventId: string): FixtureAvailabilitySummary {
    const event = requireEvent(eventId);

    requireEventManagement(event.teamId, event.season);

    return getEventAvailabilitySummary(
      event,
      getActiveTeamPlayers(event.teamId),
      availabilityResponses,
    );
  }

  // ========================================
  // PARENT / PLAYER EVENTS
  // ========================================

  function getAccountEvents(): TeamEvent[] {
    if (!__DEV__ || !activePlayerAccount) {
      return [];
    }

    return events
      .filter(accountCanViewEvent)
      .sort((first, second) =>
        `${first.date}T${first.startTime ?? "00:00"}`.localeCompare(
          `${second.date}T${second.startTime ?? "00:00"}`,
        ),
      );
  }

  // ========================================
  // ACCOUNT AVAILABILITY PLAYERS
  // ========================================

  function getAccountEventPlayers(
    eventId: string,
  ): TeamEventAvailabilityPlayer[] {
    const event = getEventById(eventId);

    if (!event || !accountCanViewEvent(event)) {
      return [];
    }

    const playerIds = getAccountPlayerIds();

    return getEventAvailabilityPlayers(
      event,
      getActiveTeamPlayers(event.teamId),
      availabilityResponses,
    ).filter((item) => playerIds.has(item.player.id));
  }

  // ========================================
  // SUBMIT EVENT AVAILABILITY
  // ========================================

  function submitEventAvailability(
    input: UpdateTeamEventAvailabilityInput,
  ): TeamEventAvailability {
    if (!__DEV__) {
      throw new Error(
        "Availability is currently available in development mode only.",
      );
    }

    if (!activePlayerAccount) {
      throw new Error("Select an authorised player account.");
    }

    const event = requireEvent(input.eventId);

    if (!accountCanViewEvent(event)) {
      throw new Error("This account cannot access the selected event.");
    }

    const player = getActiveTeamPlayers(event.teamId).find(
      (item) => item.membershipId === input.membershipId,
    );

    if (!player) {
      throw new Error("The selected team membership is unavailable.");
    }

    requireActiveAccountAuthority(player.id, playerIdentities);

    const response = saveEventAvailability(
      event,
      player,
      input,
      activePlayerAccount.id,
      availabilityResponses,
    );

    setAvailabilityResponses((previousResponses) => [
      ...previousResponses.filter(
        (item) =>
          !(
            item.eventId === response.eventId &&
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
    <TeamEventContext.Provider
      value={{
        activeTeamEvents,
        createEvents,
        getEventById,
        getTeamEvents,
        updateEvent,
        updateEventStatus,
        getAccountEvents,
        getEventPlayers,
        getEventSummary,
        getAccountEventPlayers,
        submitEventAvailability,
      }}
    >
      {children}
    </TeamEventContext.Provider>
  );
}

// ==========================================
// USE TEAM EVENTS HOOK
// ==========================================

export function useTeamEvents(): TeamEventContextValue {
  const context = useContext(TeamEventContext);

  if (!context) {
    throw new Error("useTeamEvents must be used within a TeamEventProvider.");
  }

  return context;
}
