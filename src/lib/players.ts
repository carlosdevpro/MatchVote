import { formatName } from "./formatting";
// ==========================================
// PLAYER MANAGEMENT FUNCTIONS
// ==========================================

import type {
  CreatePlayerInput,
  Player,
  PlayerPosition,
  PlayerValidationErrors,
  UpdatePlayerInput,
} from "../types";

// Supported football positions.
const validPositions: PlayerPosition[] = [
  "goalkeeper",
  "defender",
  "midfielder",
  "forward",
];

// ==========================================
// VALIDATE PLAYER INFORMATION
// ==========================================

export function validatePlayerInput(
  input: CreatePlayerInput,
): PlayerValidationErrors {
  const errors: PlayerValidationErrors = {};

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();

  // A player must belong to a team.
  if (!input.teamId.trim()) {
    errors.teamId = "A team must be selected.";
  }

  // Validate first name.
  if (!firstName) {
    errors.firstName = "First name is required.";
  } else if (firstName.length > 50) {
    errors.firstName = "First name cannot exceed 50 characters.";
  }

  // Validate last name.
  if (!lastName) {
    errors.lastName = "Last name is required.";
  } else if (lastName.length > 50) {
    errors.lastName = "Last name cannot exceed 50 characters.";
  }

  // Shirt numbers are optional.
  if (input.shirtNumber !== null) {
    if (
      !Number.isInteger(input.shirtNumber) ||
      input.shirtNumber < 1 ||
      input.shirtNumber > 99
    ) {
      errors.shirtNumber = "Enter a whole number between 1 and 99.";
    }
  }

  // Preferred position is optional.
  if (
    input.preferredPosition !== null &&
    !validPositions.includes(input.preferredPosition)
  ) {
    errors.preferredPosition = "Select a valid playing position.";
  }

  // Date of birth is optional.
  // Stored using YYYY-MM-DD format.
  if (input.dateOfBirth !== null) {
    const dateOfBirth = input.dateOfBirth.trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      errors.dateOfBirth = "Enter a valid date of birth.";
    } else {
      const date = new Date(`${dateOfBirth}T00:00:00Z`);

      const today = new Date();

      const todayString =
        `${today.getFullYear()}-` +
        `${String(today.getMonth() + 1).padStart(2, "0")}-` +
        `${String(today.getDate()).padStart(2, "0")}`;

      if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== dateOfBirth
      ) {
        errors.dateOfBirth = "Enter a valid calendar date.";
      } else if (dateOfBirth > todayString) {
        errors.dateOfBirth = "Date of birth cannot be in the future.";
      }
    }
  }

  return errors;
}

// ==========================================
// CHECK FOR VALIDATION ERRORS
// ==========================================

export function hasPlayerValidationErrors(
  errors: PlayerValidationErrors,
): boolean {
  return Object.values(errors).some(Boolean);
}

// ==========================================
// GENERATE PERMANENT PLAYER ID
// ==========================================

// MVP stands for MatchVote Player.

export function generatePlayerId(): string {
  const randomNumber = Math.floor(100000 + Math.random() * 900000);

  return `MVP-${randomNumber}`;
}

// ==========================================
// GENERATE UNIQUE PLAYER ID
// ==========================================

export function generateUniquePlayerId(existingPlayers: Player[]): string {
  const existingIds = new Set(existingPlayers.map((player) => player.id));

  const maxAttempts = 100;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const newId = generatePlayerId();

    if (!existingIds.has(newId)) {
      return newId;
    }
  }

  throw new Error("Unable to generate a unique player reference.");
}

// ==========================================
// CREATE NEW PLAYER
// ==========================================

export function createPlayer(
  input: CreatePlayerInput,
  createdBy: string,
  existingPlayers: Player[],
): Player {
  const errors = validatePlayerInput(input);

  if (hasPlayerValidationErrors(errors)) {
    throw new Error("Invalid player information.");
  }

  if (!createdBy.trim()) {
    throw new Error("A player must have a registered creator.");
  }

  return {
    id: generateUniquePlayerId(existingPlayers),
    teamId: input.teamId.trim(),
    firstName: formatName(input.firstName),
    lastName: formatName(input.lastName),
    shirtNumber: input.shirtNumber,
    preferredPosition: input.preferredPosition,
    dateOfBirth: input.dateOfBirth?.trim() ?? null,
    photoUri: null,
    status: "active",
    createdAt: new Date().toISOString(),
    createdBy: createdBy.trim(),
  };
}

// ==========================================
// UPDATE EXISTING PLAYER DETAILS
// ==========================================

export function updatePlayerDetails(
  player: Player,
  input: UpdatePlayerInput,
): Player {
  // Prevent editing archived players.

  if (player.status !== "active") {
    throw new Error("Restore this player before editing their details.");
  }

  // Reuse our existing player validation rules.

  const errors = validatePlayerInput({
    teamId: player.teamId,
    firstName: input.firstName,
    lastName: input.lastName,
    shirtNumber: input.shirtNumber,
    preferredPosition: input.preferredPosition,
    dateOfBirth: input.dateOfBirth,
  });

  if (hasPlayerValidationErrors(errors)) {
    throw new Error("Invalid player information.");
  }

  // Update editable information while retaining
  // the player's permanent identity and history.

  return {
    ...player,

    firstName: formatName(input.firstName),

    lastName: formatName(input.lastName),

    shirtNumber: input.shirtNumber,

    preferredPosition: input.preferredPosition,

    dateOfBirth: input.dateOfBirth?.trim() ?? null,
  };
}

// ==========================================
// PLAYER DISPLAY NAME
// ==========================================

export function getPlayerFullName(player: Player): string {
  return `${player.firstName} ${player.lastName}`;
}
