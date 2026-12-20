// ==========================================
// MATCHVOTE DEVELOPMENT DEMO DATA
// ==========================================

// Fictional data for development and testing.
// This must not be loaded into production.

import type {
  Club,
  Player,
  PlayerAccount,
  PlayerAccountLink,
  PlayerIdentity,
  PlayerMembership,
  PlayerPosition,
  Team,
} from "../types";

import { getCurrentSeason } from "../lib/teams";

// ==========================================
// DEMO CLUB
// ==========================================

export const DEMO_CLUB_ID = "MV-DEMO-001";

export const demoClub: Club = {
  id: DEMO_CLUB_ID,
  name: "MatchVote FC",
  town: "Barnsley",
  country: "United Kingdom",
  badgeUrl: null,
  createdAt: new Date().toISOString(),
  createdBy: "demo-user",
};

// ==========================================
// DEMO TEAMS
// ==========================================

export const demoTeams: Team[] = [
  {
    id: "MVT-DEMO-001",
    clubId: DEMO_CLUB_ID,
    name: "Rockets",
    ageGroup: "Under 13s",
    season: getCurrentSeason(),
    joiningCode: "DMR001",
    status: "active",
    badgeUrl: null,
    createdAt: new Date().toISOString(),
    createdBy: "demo-user",
  },
  {
    id: "MVT-DEMO-002",
    clubId: DEMO_CLUB_ID,
    name: "Titans",
    ageGroup: "Under 10s",
    season: getCurrentSeason(),
    joiningCode: "DMT002",
    status: "active",
    badgeUrl: null,
    createdAt: new Date().toISOString(),
    createdBy: "demo-user",
  },
  {
    id: "MVT-DEMO-003",
    clubId: DEMO_CLUB_ID,
    name: "Eagles",
    ageGroup: "Open Age",
    season: getCurrentSeason(),
    joiningCode: "DME003",
    status: "active",
    badgeUrl: null,
    createdAt: new Date().toISOString(),
    createdBy: "demo-user",
  },
];

// ==========================================
// FICTIONAL PLAYER DETAILS
// ==========================================

const fictionalPlayers: {
  firstName: string;
  lastName: string;
  shirtNumber: number;
  preferredPosition: PlayerPosition;
}[] = [
  {
    firstName: "Oliver",
    lastName: "Smith",
    shirtNumber: 1,
    preferredPosition: "goalkeeper",
  },
  {
    firstName: "Harry",
    lastName: "Wilson",
    shirtNumber: 2,
    preferredPosition: "defender",
  },
  {
    firstName: "George",
    lastName: "Taylor",
    shirtNumber: 3,
    preferredPosition: "defender",
  },
  {
    firstName: "Noah",
    lastName: "Jones",
    shirtNumber: 4,
    preferredPosition: "defender",
  },
  {
    firstName: "Charlie",
    lastName: "Brown",
    shirtNumber: 5,
    preferredPosition: "defender",
  },
  {
    firstName: "Oscar",
    lastName: "Davies",
    shirtNumber: 6,
    preferredPosition: "midfielder",
  },
  {
    firstName: "Jack",
    lastName: "Wood",
    shirtNumber: 7,
    preferredPosition: "midfielder",
  },
  {
    firstName: "Leo",
    lastName: "Thomas",
    shirtNumber: 8,
    preferredPosition: "midfielder",
  },
  {
    firstName: "Alfie",
    lastName: "Roberts",
    shirtNumber: 9,
    preferredPosition: "forward",
  },
  {
    firstName: "Jack",
    lastName: "Wood",
    shirtNumber: 10,
    preferredPosition: "forward",
  },
  {
    firstName: "Archie",
    lastName: "Walker",
    shirtNumber: 11,
    preferredPosition: "forward",
  },
];

// ==========================================
// GENERATE DEMO SQUADS
// ==========================================

// Every team receives its own independent
// squad with unique permanent player IDs.

export const demoPlayers: Player[] = demoTeams.flatMap((team, teamIndex) =>
  fictionalPlayers.map((player, playerIndex) => ({
    id: `MVP-DEMO-${teamIndex + 1}-${playerIndex + 1}`,

    teamId: team.id,

    firstName: player.firstName,

    lastName: player.lastName,

    shirtNumber: player.shirtNumber,

    preferredPosition: player.preferredPosition,

    dateOfBirth: null,

    photoUri: null,

    status: "active" as const,

    createdAt: new Date().toISOString(),

    createdBy: "demo-user",
  })),
);

// ==========================================
// GLOBAL DEMO PLAYER IDENTITIES
// ==========================================

// Convert our existing fictional players
// into permanent global player identities.
// Generate consistent registration numbers for demo players.
// These remain unchanged whenever the demo club is reloaded.

function generateDemoRegistrationNumber(index: number): string {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let value = index;
  let code = "";

  for (let position = 0; position < 4; position++) {
    code = characters.charAt(value % characters.length) + code;

    value = Math.floor(value / characters.length);
  }

  return `MVP-DM${code}`;
}
export const demoPlayerIdentities: PlayerIdentity[] = demoPlayers.map(
  (player, index) => {
    const team = demoTeams.find((item) => item.id === player.teamId);

    // Generate fictional dates of birth
    // appropriate to each team's age group.

    const seasonYear = Number(
      team?.season.slice(0, 4) ?? new Date().getFullYear(),
    );

    const birthYear =
      team?.ageGroup === "Under 13s"
        ? seasonYear - 13
        : team?.ageGroup === "Under 10s"
          ? seasonYear - 10
          : seasonYear - 25;

    return {
      id: player.id,

      registrationNumber: generateDemoRegistrationNumber(index + 1),

      firstName: player.firstName,

      lastName: player.lastName,

      dateOfBirth: `${birthYear}-10-15`,

      photoUri: player.photoUri,

      createdAt: player.createdAt,

      createdBy: player.createdBy,
    };
  },
);

// ==========================================
// GLOBAL DEMO PLAYER MEMBERSHIPS
// ==========================================

// Each existing demo player receives
// an individual team membership.

export const demoPlayerMemberships: PlayerMembership[] = demoPlayers.map(
  (player, index) => {
    const team = demoTeams.find((item) => item.id === player.teamId);

    if (!team) {
      throw new Error("Demo player references a missing team.");
    }

    return {
      id: `MVM-DEMO-${String(index + 1).padStart(4, "0")}`,

      playerId: player.id,

      teamId: team.id,

      season: team.season,

      shirtNumber: player.shirtNumber,

      preferredPosition: player.preferredPosition,

      status: "active",
      origin: "direct",

      joinedAt: player.createdAt,

      leftAt: null,

      createdAt: player.createdAt,

      createdBy: player.createdBy,
    };
  },
);

// ==========================================
// SHARED PLAYER MEMBERSHIP TEST
// ==========================================

// Oliver Smith already belongs to the Titans.
// Give the same player an additional membership
// with the Rockets without creating a new identity.

demoPlayerMemberships.push({
  id: "MVM-DEMO-SHARED-001",

  playerId: "MVP-DEMO-2-1",

  teamId: "MVT-DEMO-001",

  season: getCurrentSeason(),

  shirtNumber: 12,

  preferredPosition: "defender",

  status: "active",
  origin: "direct",

  joinedAt: new Date().toISOString(),

  leftAt: null,

  createdAt: new Date().toISOString(),

  createdBy: "demo-user",
});

// ==========================================
// DEMO PLAYER ACCOUNTS
// ==========================================

// Fictional parent, guardian and adult player
// accounts for development testing only.
//
// These accounts do not provide authentication
// and must never be loaded into production.

export const demoPlayerAccounts: PlayerAccount[] = [
  {
    id: "MVPA-DEMO-001",
    firstName: "Sarah",
    lastName: "Smith",
    createdAt: new Date().toISOString(),
  },
  {
    id: "MVPA-DEMO-002",
    firstName: "David",
    lastName: "Taylor",
    createdAt: new Date().toISOString(),
  },
  {
    id: "MVPA-DEMO-003",
    firstName: "Jack",
    lastName: "Wood",
    createdAt: new Date().toISOString(),
  },
];

// ==========================================
// DEMO PLAYER ACCOUNT RELATIONSHIPS
// ==========================================

// Links reference permanent internal player IDs.
//
// Active links represent authorised relationships
// within the fictional development environment.
//
// Pending and revoked links are included to test
// that unauthorised accounts cannot manage players.

export const demoPlayerAccountLinks: PlayerAccountLink[] = [
  // Sarah Smith — authorised parent of Oliver.
  {
    id: "MVPAL-DEMO-001",
    accountId: "MVPA-DEMO-001",
    playerId: "MVP-DEMO-2-1",
    relationship: "parent",
    status: "active",
    createdAt: new Date().toISOString(),
  },

  // Sarah Smith — authorised parent of Harry.
  {
    id: "MVPAL-DEMO-002",
    accountId: "MVPA-DEMO-001",
    playerId: "MVP-DEMO-2-2",
    relationship: "parent",
    status: "active",
    createdAt: new Date().toISOString(),
  },

  // David Taylor — authorised parent of George.
  {
    id: "MVPAL-DEMO-003",
    accountId: "MVPA-DEMO-002",
    playerId: "MVP-DEMO-1-3",
    relationship: "parent",
    status: "active",
    createdAt: new Date().toISOString(),
  },

  // Pending relationship for permission testing.
  // David must not be allowed to manage Oliver.
  {
    id: "MVPAL-DEMO-004",
    accountId: "MVPA-DEMO-002",
    playerId: "MVP-DEMO-2-1",
    relationship: "guardian",
    status: "pending",
    createdAt: new Date().toISOString(),
  },

  // Revoked relationship for permission testing.
  // David must not be allowed to manage Harry.
  {
    id: "MVPAL-DEMO-005",
    accountId: "MVPA-DEMO-002",
    playerId: "MVP-DEMO-2-2",
    relationship: "guardian",
    status: "revoked",
    createdAt: new Date().toISOString(),
  },

  // Jack Wood — adult player managing himself.
  {
    id: "MVPAL-DEMO-006",
    accountId: "MVPA-DEMO-003",
    playerId: "MVP-DEMO-3-7",
    relationship: "self",
    status: "active",
    createdAt: new Date().toISOString(),
  },
];


// ==========================================
// FICTIONAL DEVELOPMENT VENUES
// ==========================================

// These addresses are intentionally fictional.
// Never use them for real-world navigation.

export const demoVenues: import("../types").Venue[] = [
  {
    id: "MVV-DEMO-001",
    clubId: DEMO_CLUB_ID,
    teamId: null,
    name: "MatchVote Playing Fields",
    address: "1 Demo Summer Lane, Barnsley",
    postcode: "DEMO 1AA",
    pitchInformation: "Grass pitches",
    accessInstructions: "Use the main entrance and car park.",
    status: "active",
    createdAt: new Date().toISOString(),
    createdBy: "demo-user",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "MVV-DEMO-002",
    clubId: DEMO_CLUB_ID,
    teamId: null,
    name: "MatchVote Winter Centre",
    address: "2 Demo Winter Road, Barnsley",
    postcode: "DEMO 2AA",
    pitchInformation: "3G artificial pitch",
    accessInstructions: "Use the sports centre entrance.",
    status: "active",
    createdAt: new Date().toISOString(),
    createdBy: "demo-user",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "MVV-DEMO-003",
    clubId: DEMO_CLUB_ID,
    teamId: null,
    name: "MatchVote Junior Ground",
    address: "3 Demo Junior Avenue, Barnsley",
    postcode: "DEMO 3AA",
    pitchInformation: "Junior grass pitches",
    accessInstructions: "Use the junior ground car park.",
    status: "active",
    createdAt: new Date().toISOString(),
    createdBy: "demo-user",
    updatedAt: new Date().toISOString(),
  },
];

export const demoTeamVenueSettings:
  import("../types").TeamVenueSettings[] = [
    {
      teamId: "MVT-DEMO-001",
      defaultVenueId: "MVV-DEMO-001",
      homeVenueIds: ["MVV-DEMO-001", "MVV-DEMO-002"],
    },
    {
      teamId: "MVT-DEMO-002",
      defaultVenueId: "MVV-DEMO-003",
      homeVenueIds: ["MVV-DEMO-003", "MVV-DEMO-002"],
    },
    {
      teamId: "MVT-DEMO-003",
      defaultVenueId: "MVV-DEMO-001",
      homeVenueIds: ["MVV-DEMO-001", "MVV-DEMO-002"],
    },
  ];
