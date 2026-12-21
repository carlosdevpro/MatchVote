// ==========================================
// VOTING TYPES
// ==========================================

// Temporary roles used by our voting demo.
export type Role = "manager" | "parent";

// Available voting session statuses.
export type VotingStatus = "waiting" | "open" | "closed" | "cancelled";

// Store votes against individual parent IDs.
export type Votes = Record<string, string>;

// Available voting confirmation actions.
export type Confirmation = "close" | "cancel" | "publish" | null;

// ==========================================
// CLUB TYPES
// ==========================================

// Represents a registered football club.
export interface Club {
  id: string;
  name: string;
  town: string;
  country: string;
  badgeUrl: string | null;
  createdAt: string;
  createdBy: string;
}

// Information required to register a club.
export interface CreateClubInput {
  name: string;
  town: string;
  country: string;
}

// Possible club registration errors.
export interface ClubValidationErrors {
  name?: string;
  town?: string;
  country?: string;
}

// ==========================================
// MEMBERSHIP TYPES
// ==========================================

// Roles available within clubs and teams.
export type MembershipRole =
  | "club_admin"
  | "manager"
  | "assistant_manager"
  | "parent";

// ==========================================
// TEAM TYPES
// ==========================================

// A team can be active or archived.
export type TeamStatus = "active" | "archived";

// Represents an individual football team.
export interface Team {
  // Unique team identifier.
  id: string;

  // Associated club.
  // Null allows independent teams.
  clubId: string | null;

  // Team name, for example "Reds".
  name: string;

  // Age group, for example "Under 12s".
  ageGroup: string;

  // Current football season.
  season: string;

  // Code used when requesting team membership.
  joiningCode: string;

  // Current team status.
  status: TeamStatus;

  // Optional team badge.
  badgeUrl: string | null;

  // Date the team was created.
  createdAt: string;

  // User who originally created the team.
  createdBy: string;
}

// Information required to create a team.
export interface CreateTeamInput {
  clubId: string | null;
  name: string;
  ageGroup: string;
  season: string;
}

// Possible team registration errors.
export interface TeamValidationErrors {
  name?: string;
  ageGroup?: string;
  season?: string;
}

// ==========================================
// TEAM MANAGEMENT TYPES
// ==========================================

// Information that can be edited after
// a team has been registered.
export interface UpdateTeamInput {
  name: string;
  ageGroup: string;
  season: string;
}

// ==========================================
// PLAYER MANAGEMENT TYPES
// ==========================================

// A player can be active or archived.
// Archived players retain their historical records.
export type PlayerStatus = "active" | "archived";

// Supported football playing positions.
export type PlayerPosition =
  | "goalkeeper"
  | "defender"
  | "midfielder"
  | "forward";

// ==========================================
// GLOBAL PLAYER IDENTITY
// ==========================================

// A permanent player identity independent
// of any individual club or team.

export interface PlayerIdentity {
  // Permanent internal player identifier.
  id: string;

  // Unique MatchVote registration number.
  registrationNumber: string;

  firstName: string;
  lastName: string;

  // Stored in YYYY-MM-DD format.
  dateOfBirth: string | null;

  // Shared player profile photograph.
  photoUri: string | null;

  // Original registration information.
  createdAt: string;
  createdBy: string;
}

// ==========================================
// PLAYER ACCOUNT OWNERSHIP TYPES
// ==========================================

// Defines an account's relationship to
// an individual global player identity.

export type PlayerAccountRelationship = "self" | "parent" | "guardian";

// Determines whether an account-to-player
// relationship currently grants authority.

export type PlayerAccountLinkStatus = "pending" | "active" | "revoked";

// Represents an account that can manage
// one or more linked player identities.
//
// Temporary development account structure.
// Authentication will be introduced separately.

export interface PlayerAccount {
  // Unique account identifier.
  id: string;

  firstName: string;
  lastName: string;

  // Date the account was created.
  createdAt: string;
}

// Connects a player account to an individual
// permanent global player identity.
//
// An account can have multiple player links.
// A player can have multiple authorised accounts.

export interface PlayerAccountLink {
  // Unique relationship identifier.
  id: string;

  // Associated player account.
  accountId: string;

  // Permanent global player identifier.
  playerId: string;

  // Account's relationship to the player.
  relationship: PlayerAccountRelationship;

  // Current authorisation status.
  status: PlayerAccountLinkStatus;

  // Date the relationship was created.
  createdAt: string;
}

// ==========================================
// PLAYER TEAM MEMBERSHIPS
// ==========================================

// Status of an individual team membership.
export type PlayerMembershipStatus =
  | "pending"
  | "active"
  | "archived"
  | "rejected"
  | "withdrawn";

// Connects a permanent player identity
// to an individual team and season.

export interface PlayerMembership {
  // Unique membership identifier.
  id: string;

  // Permanent global player identifier.
  playerId: string;

  // Associated team.
  teamId: string;

  // Season associated with this membership.
  season: string;

  // Team-specific playing information.
  shirtNumber: number | null;
  preferredPosition: PlayerPosition | null;

  // Current membership status.
  status: PlayerMembershipStatus;

  // Membership history.
  joinedAt: string | null;
  leftAt: string | null;

  // How the membership was originally created.
  origin: "direct" | "request";

  // Original membership request information.
  createdAt: string;
  createdBy: string;
}

// ==========================================
// COMBINED TEAM PLAYER
// ==========================================

// Combines global player information with
// the player's individual team membership.
//
// Used by squad lists, player profiles,
// team selection and future match features.

export interface TeamPlayer extends PlayerIdentity {
  membershipId: string;
  teamId: string;
  season: string;
  shirtNumber: number | null;
  preferredPosition: PlayerPosition | null;
  status: PlayerMembershipStatus;
  joinedAt: string | null;
  leftAt: string | null;
}

// ==========================================
// GLOBAL PLAYER REGISTRATION INPUTS
// ==========================================

// Information required to register
// a completely new player identity.

export interface CreatePlayerIdentityInput {
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
}

// Information required to associate
// an existing player with a team.

export interface CreatePlayerMembershipInput {
  playerId: string;
  teamId: string;
  season: string;
  shirtNumber: number | null;
  preferredPosition: PlayerPosition | null;
}

// Editable global personal information.

export interface UpdatePlayerIdentityInput {
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
}

// Editable team-specific information.

export interface UpdatePlayerMembershipInput {
  shirtNumber: number | null;
  preferredPosition: PlayerPosition | null;
}

// Complete player record.
export interface Player {
  id: string;
  teamId: string;
  firstName: string;
  lastName: string;
  shirtNumber: number | null;
  preferredPosition: PlayerPosition | null;
  dateOfBirth: string | null;
  photoUri: string | null;
  status: PlayerStatus;
  createdAt: string;
  createdBy: string;
}

// Information required when registering a player.
export interface CreatePlayerInput {
  teamId: string;
  firstName: string;
  lastName: string;
  shirtNumber: number | null;
  preferredPosition: PlayerPosition | null;
  dateOfBirth: string | null;
}

// Validation messages for the registration form.
export interface PlayerValidationErrors {
  teamId?: string;
  firstName?: string;
  lastName?: string;
  shirtNumber?: string;
  preferredPosition?: string;
  dateOfBirth?: string;
}

// ==========================================
// UPDATE EXISTING PLAYER INFORMATION
// ==========================================

// Only editable player information is included.
// Permanent references and historical records
// must remain unchanged.

export interface UpdatePlayerInput {
  firstName: string;
  lastName: string;
  shirtNumber: number | null;
  preferredPosition: PlayerPosition | null;
  dateOfBirth: string | null;
}

// ==========================================
// TEAM CALENDAR AND FIXTURES
// ==========================================

export type CalendarEventType =
  | "fixture"
  | "training"
  | "tournament"
  | "meeting"
  | "social"
  | "presentation"
  | "other";

export type FixtureType =
  | "league"
  | "cup"
  | "friendly"
  | "tournament"
  | "other";

export type FixtureLocation = "home" | "away" | "neutral";

export type CalendarEventStatus =
  | "scheduled"
  | "postponed"
  | "cancelled"
  | "completed"
  | "removed";

// Shared calendar event information.

export interface CalendarEvent {
  id: string;

  teamId: string;
  season: string;

  eventType: CalendarEventType;
  title: string;

  date: string;
  startTime: string;
  arrivalTime: string | null;
  endTime: string | null;
  timeZone: string;

  venue: string;
  address: string;
  postcode: string;

  notes: string;

  status: CalendarEventStatus;

  // Increment when important scheduling
  // information changes.
  scheduleVersion: number;

  createdAt: string;
  createdBy: string;

  updatedAt: string;
  updatedBy: string;
}

// Match-specific calendar information.

export interface Fixture extends CalendarEvent {
  eventType: "fixture";

  opposition: string;
  fixtureType: FixtureType;
  location: FixtureLocation;

  pitchInformation: string;
  kitRequirements: string;
}

// Information required to create or edit
// a fixture.

export interface CreateFixtureInput {
  teamId: string;
  season: string;

  opposition: string;
  fixtureType: FixtureType;
  location: FixtureLocation;

  date: string;
  startTime: string;
  arrivalTime: string | null;
  endTime: string | null;
  timeZone: string;

  venue: string;
  address: string;
  postcode: string;

  pitchInformation: string;
  kitRequirements: string;
  notes: string;
}

// ==========================================
// FIXTURE PLAYER AVAILABILITY
// ==========================================

export type AvailabilityResponse = "available" | "unavailable" | "unsure";

export type AvailabilityStatus = AvailabilityResponse | "awaiting_response";

// A saved response for an individual
// player's team membership and fixture.

export interface FixtureAvailability {
  id: string;

  fixtureId: string;
  playerId: string;
  membershipId: string;

  response: AvailabilityResponse;

  notes: string;

  // Identifies the fixture schedule
  // that the player responded to.
  scheduleVersion: number;

  respondedByAccountId: string;
  respondedAt: string;
}

// Information submitted by an authorised
// parent or player account.

export interface UpdateFixtureAvailabilityInput {
  fixtureId: string;
  membershipId: string;

  response: AvailabilityResponse;
  notes: string;
  scheduleVersion: number;
}

// Combined player and availability
// information for the manager's screen.

export interface FixtureAvailabilityPlayer {
  player: TeamPlayer;

  status: AvailabilityStatus;

  response: FixtureAvailability | null;

  requiresReconfirmation: boolean;
}

// Availability totals for fixture cards,
// calendar events and availability pages.

export interface FixtureAvailabilitySummary {
  totalPlayers: number;

  available: number;
  unavailable: number;
  unsure: number;
  awaitingResponse: number;
}

// ==========================================
// SAVED VENUES
// ==========================================

export type VenueStatus = "active" | "archived";

export interface CreateVenueInput {
  name: string;
  address: string;
  postcode: string;
  pitchInformation: string;
  accessInstructions: string;
}

export interface Venue extends CreateVenueInput {
  id: string;

  // Club-owned or independent-team-owned.
  clubId: string | null;
  teamId: string | null;

  status: VenueStatus;

  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export interface TeamVenueSettings {
  teamId: string;
  defaultVenueId: string | null;
  homeVenueIds: string[];
}

// ==========================================
// NON-MATCH CALENDAR EVENTS
// ==========================================

export type TeamEventType = Exclude<CalendarEventType, "fixture">;

export type TeamEventTimeMode = "scheduled" | "all_day" | "to_be_confirmed";

export type TeamEventRepeatFrequency = "none" | "weekly" | "fortnightly";

export interface CreateTeamEventInput {
  teamId: string;
  season: string;

  eventType: TeamEventType;
  title: string;

  date: string;
  endDate: string;

  timeMode: TeamEventTimeMode;

  startTime: string | null;
  arrivalTime: string | null;
  endTime: string | null;

  timeZone: string;

  venueId: string | null;
  venue: string;
  address: string;
  postcode: string;

  pitchInformation: string;
  accessInstructions: string;
  kitRequirements: string;
  notes: string;

  requiresAvailability: boolean;
}

export interface TeamEvent extends CreateTeamEventInput {
  id: string;

  status: CalendarEventStatus;

  seriesId: string | null;

  scheduleVersion: number;

  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}

export interface TeamEventRecurrence {
  frequency: TeamEventRepeatFrequency;
  repeatUntil: string | null;
}

export type TeamEventEditScope = "single" | "this_and_future";

export type TeamCalendarEntry = Fixture | TeamEvent;

// ==========================================
// NON-MATCH EVENT AVAILABILITY
// ==========================================

export interface TeamEventAvailability {
  id: string;
  eventId: string;
  playerId: string;
  membershipId: string;

  response: AvailabilityResponse;
  notes: string;

  scheduleVersion: number;

  respondedByAccountId: string;
  respondedAt: string;
}

export interface UpdateTeamEventAvailabilityInput {
  eventId: string;
  membershipId: string;

  response: AvailabilityResponse;
  notes: string;

  scheduleVersion: number;
}

// ==========================================
// LIVE MATCH MANAGEMENT
// ==========================================

export type LiveMatchStatus =
  | "preparing"
  | "in_progress"
  | "interval"
  | "completed"
  | "abandoned";

export type MatchClockStatus =
  | "not_started"
  | "running"
  | "paused"
  | "finished";

// Configurable match duration for different
// age groups and competition formats.

export interface MatchFormat {
  numberOfPeriods: number;
  minutesPerPeriod: number;
  rollingSubstitutions: boolean;
}

// ==========================================
// MATCHDAY SQUAD
// ==========================================

// Historical snapshot of a selected player.
// Availability does not restrict selection.

export interface MatchSquadPlayer {
  playerId: string;
  membershipId: string;

  firstName: string;
  lastName: string;

  shirtNumber: number | null;
  preferredPosition: PlayerPosition | null;

  availabilityAtSelection: AvailabilityStatus;

  isStartingPlayer: boolean;

  selectedAt: string;
  selectedBy: string;
}

// ==========================================
// LIVE MATCH CLOCK
// ==========================================

export interface MatchClock {
  status: MatchClockStatus;

  currentPeriod: number;

  // Accumulated playing time in this period.
  elapsedSeconds: number;

  // Timestamp when the clock last started
  // or resumed. Null when not running.
  runningSince: string | null;
}

// ==========================================
// LIVE MATCH EVENTS
// ==========================================

export type MatchEventType =
  | "goal"
  | "opposition_goal"
  | "penalty_scored"
  | "penalty_missed"
  | "opposition_penalty_scored"
  | "opposition_penalty_missed"
  | "own_goal"
  | "opposition_own_goal"
  | "yellow_card"
  | "second_yellow_card"
  | "red_card"
  | "substitution"
  | "injury"
  | "note"
  | "opposition_yellow_card"
  | "opposition_second_yellow_card"
  | "opposition_red_card";

export type MatchEventStatus = "active" | "voided";

export interface CreateMatchEventInput {
  eventType: MatchEventType;

  period: number;
  elapsedSeconds: number;

  // Selected matchday squad membership.
  playerMembershipId: string | null;

  // Optional assist for a goal.
  assistMembershipId: string | null;

  // Player entering the pitch during
  // a substitution.
  replacementMembershipId: string | null;

  notes: string;
}

export interface MatchEvent extends CreateMatchEventInput {
  id: string;
  matchId: string;

  status: MatchEventStatus;

  createdAt: string;
  createdBy: string;

  updatedAt: string;
  updatedBy: string;

  voidedAt: string | null;
  voidedBy: string | null;
}

// ==========================================
// MATCH VOTING
// ==========================================

export interface MatchVote {
  id: string;
  sessionId: string;

  voterAccountId: string;
  playerMembershipId: string;

  submittedAt: string;
}

export interface MatchVotingSession {
  id: string;
  matchId: string;

  status: VotingStatus;

  eligibleMembershipIds: string[];

  votes: MatchVote[];

  openedAt: string | null;
  openedBy: string | null;

  closedAt: string | null;
  closedBy: string | null;

  publishedAt: string | null;
  publishedBy: string | null;
}

// ==========================================
// LIVE MATCH RECORD
// ==========================================

export interface LiveMatch {
  managerAwardMembershipId?: string;
  id: string;

  // Links reporting to the original fixture.
  fixtureId: string;

  teamId: string;
  season: string;

  // Historical fixture information.
  teamName: string;
  opposition: string;
  fixtureDate: string;
  fixtureType: FixtureType;
  location: FixtureLocation;

  fixtureScheduleVersion: number;

  status: LiveMatchStatus;

  format: MatchFormat;
  clock: MatchClock;

  squad: MatchSquadPlayer[];
  events: MatchEvent[];

  votingSession: MatchVotingSession | null;

  startedAt: string | null;
  completedAt: string | null;

  createdAt: string;
  createdBy: string;

  updatedAt: string;
  updatedBy: string;
}

export interface CreateLiveMatchInput {
  fixtureId: string;
  format: MatchFormat;
}

export interface MatchScore {
  teamGoals: number;
  oppositionGoals: number;
}

// ==========================================
// PLAYER MATCH STATISTICS
// ==========================================

export interface PlayerMatchStatistics {
  managerPlayerOfTheMatchAwards: number;
  matchId: string;
  fixtureId: string;

  playerId: string;
  membershipId: string;

  teamId: string;
  season: string;

  appearances: number;
  starts: number;

  goals: number;
  assists: number;
  ownGoals: number;

  yellowCards: number;
  redCards: number;

  penaltiesScored: number;
  penaltiesMissed: number;

  playerOfTheMatchAwards: number;
}
