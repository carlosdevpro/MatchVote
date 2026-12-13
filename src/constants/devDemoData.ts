// ==========================================
// MATCHVOTE DEVELOPMENT DEMO DATA
// ==========================================

// Fictional data for development and testing.
// This must not be loaded into production.

import type { Club, Player, PlayerPosition, Team } from "../types";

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
