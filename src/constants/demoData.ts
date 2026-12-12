// =====================================
// MATCHVOTE - TEMPORARY DEVELOPMENT DATA
// =====================================

// This fictional data is for testing only.
// Eventually, the database will supply
// the actual club, team and player data.

// =====================================
// DEMO PLAYERS
// =====================================

export const players = [
  "Player 1",
  "Player 2",
  "Player 3",
  "Player 4",
  "Player 5",
];

// =====================================
// DEMO PARENTS
// =====================================

export const parents = [
  "Parent 1",
  "Parent 2",
  "Parent 3",
  "Parent 4",
  "Parent 5",
  "Parent 6",
  "Parent 7",
  "Parent 8",
  "Parent 9",
  "Parent 10",
];

// =====================================
// DEMO CLUB
// =====================================

export const demoClub = {
  id: "demo-club-001",
  name: "Example Football Club",
};

// =====================================
// DEMO TEAM
// =====================================

export const demoTeam = {
  id: "demo-team-001",
  clubId: demoClub.id,
  name: "Example Team",
  ageGroup: "Under 10s",
  joiningCode: "MV-DEMO01",
};

// =====================================
// DEMO FIXTURE
// =====================================

export const demoFixture = {
  id: "demo-fixture-001",
  teamId: demoTeam.id,
  homeTeam: "Home",
  awayTeam: "Away",
};
