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
