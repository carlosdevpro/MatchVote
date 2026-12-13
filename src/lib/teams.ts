import type {
  CreateTeamInput,
  Team,
  TeamStatus,
  TeamValidationErrors,
  UpdateTeamInput,
} from "../types";

import { formatName } from "./formatting";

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

    name: formatName(input.name),

    ageGroup: input.ageGroup.trim(),

    season: input.season.trim(),

    joiningCode: generateJoiningCode(),

    status: "active",

    badgeUrl: null,

    createdAt: new Date().toISOString(),

    createdBy: userId.trim(),
  };
}

// ==========================================
// UPDATE TEAM DETAILS
// ==========================================

// Update an existing team's editable details
// without changing its permanent identity.

export function updateTeamDetails(team: Team, input: UpdateTeamInput): Team {
  // Prevent archived teams from being edited.
  if (team.status !== "active") {
    throw new Error("Restore this team before editing its details.");
  }

  // Reuse our existing team validation.
  const errors = validateTeamInput({
    clubId: team.clubId,
    name: input.name,
    ageGroup: input.ageGroup,
    season: input.season,
  });

  if (hasTeamValidationErrors(errors)) {
    throw new Error("Invalid team details.");
  }

  // Preserve the current season until we
  // introduce proper season history.
  if (input.season.trim() !== team.season) {
    throw new Error(
      "Season changes will be available when season management is introduced.",
    );
  }

  // Preserve all existing team information
  // and replace only the editable details.
  return {
    ...team,

    name: formatName(input.name),

    ageGroup: input.ageGroup.trim(),
  };
}

// ==========================================
// UNIQUE JOINING CODE
// ==========================================

// Generate a new joining code that is not
// currently assigned to any registered team.

export function generateUniqueJoiningCode(existingTeams: Team[]): string {
  // Collect all existing joining codes,
  // including those belonging to archived teams.
  const existingCodes = new Set(existingTeams.map((team) => team.joiningCode));

  // Limit the number of attempts to prevent
  // an unlimited loop.
  const maxAttempts = 100;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const newCode = generateJoiningCode();

    if (!existingCodes.has(newCode)) {
      return newCode;
    }
  }

  throw new Error(
    "Unable to generate a unique joining code. Please try again.",
  );
}

// ==========================================
// REGENERATE TEAM JOINING CODE
// ==========================================

// Replace the team's joining code without
// changing its permanent team reference.

export function regenerateTeamJoiningCode(
  team: Team,
  existingTeams: Team[],
): Team {
  // Archived teams cannot generate new codes.
  if (team.status !== "active") {
    throw new Error("Restore this team before generating a new joining code.");
  }

  // Include the current team to ensure that
  // its existing code cannot be generated again.
  const newCode = generateUniqueJoiningCode([...existingTeams, team]);

  return {
    ...team,

    joiningCode: newCode,
  };
}

// ==========================================
// UPDATE TEAM STATUS
// ==========================================

// Archive or restore a team without deleting
// any of its existing information.

export function updateTeamStatus(team: Team, status: TeamStatus): Team {
  return {
    ...team,

    status,
  };
}
