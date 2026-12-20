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
