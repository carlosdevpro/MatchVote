import type { CreateTeamInput, Team, TeamValidationErrors } from "../types";

// ==========================================
// TEAM VALIDATION
// ==========================================

// Validate the information entered by the user.
export function validateTeamInput(
  input: CreateTeamInput,
): TeamValidationErrors {
  const errors: TeamValidationErrors = {};

  const name = input.name.trim();
  const ageGroup = input.ageGroup.trim();
  const season = input.season.trim();

  // Validate the team name.
  if (!name) {
    errors.name = "Please enter your team name.";
  } else if (name.length < 2) {
    errors.name = "Team name must contain at least 2 characters.";
  } else if (name.length > 100) {
    errors.name = "Team name cannot exceed 100 characters.";
  }

  // Validate the age group.
  if (!ageGroup) {
    errors.ageGroup = "Please select an age group.";
  } else if (ageGroup.length > 50) {
    errors.ageGroup = "Age group cannot exceed 50 characters.";
  }

  // Validate the football season.
  if (!season) {
    errors.season = "Please enter the football season.";
  } else if (!/^\d{4}\/\d{2}$/.test(season)) {
    errors.season = "Please use the format 2026/27.";
  } else {
    // Check that the season covers consecutive years.
    const startYear = Number(season.slice(0, 4));
    const endYear = Number(season.slice(5));

    if ((startYear + 1) % 100 !== endYear) {
      errors.season = "The season must cover consecutive years.";
    }
  }

  return errors;
}

// Check whether validation has returned any errors.
export function hasTeamValidationErrors(errors: TeamValidationErrors): boolean {
  return Object.values(errors).some(Boolean);
}

// ==========================================
// TEAM IDENTIFIER
// ==========================================

// Generate a temporary six-digit team reference.
export function generateTeamId(): string {
  const number = Math.floor(100000 + Math.random() * 900000);

  return `MVT-${number}`;
}

// ==========================================
// TEAM JOINING CODE
// ==========================================

// Generate a temporary six-character joining code.
export function generateJoiningCode(): string {
  // Avoid easily confused characters,
  // such as O, 0, I and 1.
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let code = "";

  // Select six random characters.
  for (let i = 0; i < 6; i++) {
    const randomIndex = Math.floor(Math.random() * characters.length);

    code += characters[randomIndex];
  }

  return code;
}

// ==========================================
// FOOTBALL SEASON
// ==========================================

// Calculate the current football season.
// For now, a new season begins on 1 July.
export function getCurrentSeason(): string {
  const today = new Date();

  const year = today.getFullYear();
  const month = today.getMonth();

  // JavaScript months start at zero.
  // January = 0, July = 6.
  const startYear = month >= 6 ? year : year - 1;

  const endYear = String(startYear + 1).slice(-2);

  return `${startYear}/${endYear}`;
}

// ==========================================
// CREATE TEAM
// ==========================================

// Create a complete team object.
export function createTeam(input: CreateTeamInput, userId: string): Team {
  // Validate the team before creating it.
  const errors = validateTeamInput(input);

  if (hasTeamValidationErrors(errors)) {
    throw new Error("Invalid team registration details.");
  }

  // Ensure a creator has been provided.
  if (!userId.trim()) {
    throw new Error("A team creator is required.");
  }

  // Return the newly created team.
  return {
    id: generateTeamId(),

    // Null represents an independent team.
    clubId: input.clubId,

    name: input.name.trim(),

    ageGroup: input.ageGroup.trim(),

    season: input.season.trim(),

    joiningCode: generateJoiningCode(),

    status: "active",

    badgeUrl: null,

    createdAt: new Date().toISOString(),

    createdBy: userId.trim(),
  };
}
