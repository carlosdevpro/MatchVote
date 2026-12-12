// ==========================================
// MATCHVOTE - CLUB MANAGEMENT LOGIC
// ==========================================

import type { Club, ClubValidationErrors, CreateClubInput } from "../types";

// ==========================================
// VALIDATE CLUB REGISTRATION
// ==========================================

export function validateClubInput(
  input: CreateClubInput,
): ClubValidationErrors {
  // Start with an empty object to store errors.
  const errors: ClubValidationErrors = {};

  // Remove unnecessary spaces.
  const name = input.name.trim();
  const town = input.town.trim();
  const country = input.country.trim();

  // Validate the club name.
  if (!name) {
    errors.name = "Please enter your club name.";
  } else if (name.length < 3) {
    errors.name = "Club name must contain at least 3 characters.";
  } else if (name.length > 100) {
    errors.name = "Club name cannot exceed 100 characters.";
  }

  // Town is optional.
  if (town.length > 100) {
    errors.town = "Town cannot exceed 100 characters.";
  }

  // Country is required.
  if (!country) {
    errors.country = "Please enter your country.";
  } else if (country.length > 100) {
    errors.country = "Country cannot exceed 100 characters.";
  }

  return errors;
}

// ==========================================
// CHECK FOR VALIDATION ERRORS
// ==========================================

export function hasClubValidationErrors(errors: ClubValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

// ==========================================
// GENERATE TEMPORARY CLUB IDENTIFIER
// ==========================================

export function generateClubId(): string {
  // Generate a random six-digit number.
  const number = Math.floor(100000 + Math.random() * 900000);

  // Add the MatchVote prefix.
  return `MV-${number}`;
}

// ==========================================
// CREATE A NEW CLUB
// ==========================================

export function createClub(input: CreateClubInput, userId: string): Club {
  // Validate the information before creating a club.
  const errors = validateClubInput(input);

  if (hasClubValidationErrors(errors)) {
    throw new Error("Invalid club registration details.");
  }

  // Make sure a creator has been provided.
  if (!userId.trim()) {
    throw new Error("A club creator is required.");
  }

  // Create and return the complete club object.
  return {
    id: generateClubId(),
    name: input.name.trim(),
    town: input.town.trim(),
    country: input.country.trim(),
    badgeUrl: null,
    createdAt: new Date().toISOString(),
    createdBy: userId.trim(),
  };
}
