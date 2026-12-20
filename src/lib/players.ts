import { formatName } from "./formatting";
// ==========================================
// PLAYER MANAGEMENT FUNCTIONS
// ==========================================

import type {
  CreatePlayerIdentityInput,
  CreatePlayerInput,
  CreatePlayerMembershipInput,
  Player,
  PlayerIdentity,
  PlayerMembership,
  PlayerPosition,
  PlayerValidationErrors,
  TeamPlayer,
  UpdatePlayerIdentityInput,
  UpdatePlayerInput,
  UpdatePlayerMembershipInput,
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

export function getPlayerFullName(
  player: Pick<PlayerIdentity, "firstName" | "lastName">,
): string {
  return `${player.firstName} ${player.lastName}`;
}

// ==========================================
// GLOBAL PLAYER IDENTIFIER GENERATION
// ==========================================

// Generate a temporary internal identifier.
//
// These identifiers are suitable for our
// development environment. Supabase will
// provide database-generated UUIDs later.

function generateInternalIdentifier(prefix: string): string {
  const characters = "0123456789ABCDEF";

  let identifier = "";

  for (let index = 0; index < 16; index++) {
    identifier += characters.charAt(
      Math.floor(Math.random() * characters.length),
    );
  }

  return `${prefix}-${identifier}`;
}

// ==========================================
// GENERATE UNIQUE GLOBAL PLAYER ID
// ==========================================

export function generatePlayerIdentityId(
  existingPlayers: PlayerIdentity[],
): string {
  const existingIds = new Set(existingPlayers.map((player) => player.id));

  for (let attempt = 0; attempt < 100; attempt++) {
    const newId = generateInternalIdentifier("PID");

    if (!existingIds.has(newId)) {
      return newId;
    }
  }

  throw new Error("Unable to generate a unique player identity.");
}

// ==========================================
// GENERATE UNIQUE REGISTRATION NUMBER
// ==========================================

// Public-facing MatchVote registration number.
//
// Six alphanumeric characters provide over
// one billion possible combinations.
//
// Confusing characters O, I, 0 and 1
// are deliberately excluded.

const registrationCharacters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const registrationCodeLength = 6;

export function generateRegistrationNumber(
  existingPlayers: PlayerIdentity[],
): string {
  const existingNumbers = new Set(
    existingPlayers.map((player) => player.registrationNumber),
  );

  for (let attempt = 0; attempt < 100; attempt++) {
    let registrationCode = "";

    for (let index = 0; index < registrationCodeLength; index++) {
      registrationCode += registrationCharacters.charAt(
        Math.floor(Math.random() * registrationCharacters.length),
      );
    }

    const registrationNumber = `MVP-${registrationCode}`;

    if (!existingNumbers.has(registrationNumber)) {
      return registrationNumber;
    }
  }

  throw new Error("Unable to generate a unique registration number.");
}

// ==========================================
// GENERATE UNIQUE MEMBERSHIP ID
// ==========================================

// Each team membership has its own identifier,
// independent of the player's permanent identity.

export function generateMembershipId(
  existingMemberships: PlayerMembership[],
): string {
  const existingIds = new Set(
    existingMemberships.map((membership) => membership.id),
  );

  for (let attempt = 0; attempt < 100; attempt++) {
    const newId = generateInternalIdentifier("MVM");

    if (!existingIds.has(newId)) {
      return newId;
    }
  }

  throw new Error("Unable to generate a unique membership reference.");
}

// ==========================================
// VALIDATE GLOBAL PLAYER IDENTITY
// ==========================================

export function validatePlayerIdentityInput(
  input: CreatePlayerIdentityInput,
): PlayerValidationErrors {
  // Reuse existing personal information
  // validation without requiring a real team.

  return validatePlayerInput({
    teamId: "identity-validation",
    firstName: input.firstName,
    lastName: input.lastName,
    dateOfBirth: input.dateOfBirth,
    shirtNumber: null,
    preferredPosition: null,
  });
}

// ==========================================
// CREATE GLOBAL PLAYER IDENTITY
// ==========================================

export function createPlayerIdentity(
  input: CreatePlayerIdentityInput,
  createdBy: string,
  existingPlayers: PlayerIdentity[],
): PlayerIdentity {
  const errors = validatePlayerIdentityInput(input);

  if (hasPlayerValidationErrors(errors)) {
    throw new Error("Invalid player identity information.");
  }

  if (!createdBy.trim()) {
    throw new Error("A player must have a registered creator.");
  }

  return {
    id: generatePlayerIdentityId(existingPlayers),

    registrationNumber: generateRegistrationNumber(existingPlayers),

    firstName: formatName(input.firstName),

    lastName: formatName(input.lastName),

    dateOfBirth: input.dateOfBirth?.trim() ?? null,

    photoUri: null,

    createdAt: new Date().toISOString(),

    createdBy: createdBy.trim(),
  };
}

// ==========================================
// VALIDATE TEAM MEMBERSHIP INFORMATION
// ==========================================

export function validatePlayerMembershipInput(
  input: UpdatePlayerMembershipInput,
): void {
  // Shirt numbers are optional.

  if (
    input.shirtNumber !== null &&
    (!Number.isInteger(input.shirtNumber) ||
      input.shirtNumber < 1 ||
      input.shirtNumber > 99)
  ) {
    throw new Error("Enter a whole shirt number between 1 and 99.");
  }

  // Preferred positions are optional.

  if (
    input.preferredPosition !== null &&
    !validPositions.includes(input.preferredPosition)
  ) {
    throw new Error("Select a valid playing position.");
  }
}

// ==========================================
// CREATE PLAYER TEAM MEMBERSHIP
// ==========================================

export function createPlayerMembership(
  input: CreatePlayerMembershipInput,
  createdBy: string,
  existingMemberships: PlayerMembership[],
  initialStatus: "pending" | "active" = "pending",
): PlayerMembership {
  if (!input.playerId.trim()) {
    throw new Error("A player must be selected.");
  }

  if (!input.teamId.trim()) {
    throw new Error("A team must be selected.");
  }

  if (!createdBy.trim()) {
    throw new Error("A membership must have a registered creator.");
  }

  const playerId = input.playerId.trim();

  const teamId = input.teamId.trim();

  const season = input.season.trim();

  // Validate the season format.

  if (!/^\d{4}\/\d{2}$/.test(season)) {
    throw new Error("Enter a valid season.");
  }

  const startYear = Number(season.slice(0, 4));

  const endYear = Number(season.slice(5));

  if ((startYear + 1) % 100 !== endYear) {
    throw new Error("The season must contain consecutive years.");
  }

  validatePlayerMembershipInput(input);

  // Prevent duplicate memberships for the
  // same player, team and season.

  const existingMembership = existingMemberships.find(
    (membership) =>
      membership.playerId === playerId &&
      membership.teamId === teamId &&
      membership.season === season &&
      membership.status !== "withdrawn",
  );

  if (existingMembership) {
    throw new Error(
      "This player already has a membership record " +
        "for this team and season.",
    );
  }

  const now = new Date().toISOString();

  return {
    id: generateMembershipId(existingMemberships),

    playerId,

    teamId,

    season,

    shirtNumber: input.shirtNumber,

    preferredPosition: input.preferredPosition,

    status: initialStatus,
    origin: initialStatus === "pending" ? "request" : "direct",

    joinedAt: initialStatus === "active" ? now : null,

    leftAt: null,

    createdAt: now,

    createdBy: createdBy.trim(),
  };
}

// ==========================================
// UPDATE GLOBAL PLAYER IDENTITY
// ==========================================

export function updatePlayerIdentity(
  player: PlayerIdentity,
  input: UpdatePlayerIdentityInput,
): PlayerIdentity {
  const errors = validatePlayerIdentityInput(input);

  if (hasPlayerValidationErrors(errors)) {
    throw new Error("Invalid player identity information.");
  }

  // Preserve permanent identifiers,
  // photographs and registration history.

  return {
    ...player,

    firstName: formatName(input.firstName),

    lastName: formatName(input.lastName),

    dateOfBirth: input.dateOfBirth?.trim() ?? null,
  };
}

// ==========================================
// UPDATE PLAYER TEAM MEMBERSHIP
// ==========================================

export function updatePlayerMembership(
  membership: PlayerMembership,
  input: UpdatePlayerMembershipInput,
): PlayerMembership {
  if (membership.status !== "active") {
    throw new Error("Only active memberships can be edited.");
  }

  validatePlayerMembershipInput(input);

  // Only update team-specific information.

  return {
    ...membership,

    shirtNumber: input.shirtNumber,

    preferredPosition: input.preferredPosition,
  };
}

// ==========================================
// NORMALISE PLAYER NAME FOR COMPARISON
// ==========================================

// Normalisation is used for searching only.
// The player's original display name is retained.

function normalisePlayerName(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[’‘]/g, "'")
    .toLowerCase();
}
// ==========================================
// RESOLVE PENDING PLAYER MEMBERSHIP
// ==========================================

export function resolvePendingPlayerMembership(
  membership: PlayerMembership,
  decision: "active" | "rejected",
): PlayerMembership {
  // Only pending memberships can be resolved
  // through the approval process.

  if (membership.status !== "pending") {
    throw new Error("Only pending memberships can be approved or rejected.");
  }

  // Protect against unsupported decisions.

  if (decision !== "active" && decision !== "rejected") {
    throw new Error("Invalid membership decision.");
  }

  // Pending memberships must not contain
  // previous joining or leaving dates.

  if (membership.joinedAt !== null || membership.leftAt !== null) {
    throw new Error("The pending membership contains invalid history.");
  }

  // Revalidate membership information
  // before allowing the player to join.

  if (decision === "active") {
    validatePlayerMembershipInput(membership);
  }

  // Preserve the existing membership record
  // and update only its status and history.

  return {
    ...membership,
    status: decision,
    joinedAt: decision === "active" ? new Date().toISOString() : null,
    leftAt: null,
  };
}

// ==========================================
// FIND POTENTIAL DUPLICATE PLAYERS
// ==========================================

// Matching names and dates of birth indicate
// a potential duplicate, not a confirmed identity.
//
// Multiple players may legitimately have
// identical names and dates of birth.

export function findPotentialDuplicatePlayers(
  input: CreatePlayerIdentityInput,
  existingPlayers: PlayerIdentity[],
): PlayerIdentity[] {
  const firstName = normalisePlayerName(input.firstName);

  const lastName = normalisePlayerName(input.lastName);

  const dateOfBirth = input.dateOfBirth?.trim();

  // A date of birth is required for
  // reliable exact-match duplicate detection.

  if (!firstName || !lastName || !dateOfBirth) {
    return [];
  }

  return existingPlayers.filter(
    (player) =>
      normalisePlayerName(player.firstName) === firstName &&
      normalisePlayerName(player.lastName) === lastName &&
      player.dateOfBirth === dateOfBirth,
  );
}

// ==========================================
// NORMALISE PLAYER REGISTRATION NUMBER
// ==========================================

// Accept registration numbers with or
// without the MVP prefix.
//
// Convert lowercase letters to uppercase
// and remove unnecessary whitespace.

export function normaliseRegistrationNumber(value: string): string {
  const cleanedValue = value.trim().toUpperCase().replace(/\s+/g, "");

  const codePattern = new RegExp(
    `^[${registrationCharacters}]{${registrationCodeLength}}$`,
  );

  // Accept the six-character code on its own.

  if (codePattern.test(cleanedValue)) {
    return `MVP-${cleanedValue}`;
  }

  // Accept the MVP prefix without a hyphen.

  if (
    cleanedValue.startsWith("MVP") &&
    codePattern.test(cleanedValue.slice(3))
  ) {
    return `MVP-${cleanedValue.slice(3)}`;
  }

  return cleanedValue;
}

// ==========================================
// VALIDATE PLAYER REGISTRATION NUMBER
// ==========================================

export function isValidRegistrationNumber(value: string): boolean {
  const registrationNumber = normaliseRegistrationNumber(value);

  const registrationPattern = new RegExp(
    `^MVP-[${registrationCharacters}]{${registrationCodeLength}}$`,
  );

  return registrationPattern.test(registrationNumber);
}

// ==========================================
// FIND PLAYER BY REGISTRATION NUMBER
// ==========================================

// A registration number identifies a player.
//
// It does not grant ownership, membership
// approval or permission to view private data.

export function findPlayerByRegistrationNumber(
  registrationNumber: string,
  existingPlayers: PlayerIdentity[],
): PlayerIdentity | null {
  const normalisedNumber = normaliseRegistrationNumber(registrationNumber);

  if (!isValidRegistrationNumber(normalisedNumber)) {
    return null;
  }

  return (
    existingPlayers.find(
      (player) => player.registrationNumber === normalisedNumber,
    ) ?? null
  );
}

// ==========================================
// COMBINE PLAYER IDENTITY AND MEMBERSHIP
// ==========================================

// Combines permanent personal information
// with team-specific membership information.
//
// The player's global ID remains unchanged.

export function combinePlayerMembership(
  player: PlayerIdentity,
  membership: PlayerMembership,
): TeamPlayer {
  // Ensure the membership belongs to
  // the correct player.

  if (membership.playerId !== player.id) {
    throw new Error("This membership does not belong to the selected player.");
  }

  return {
    ...player,

    membershipId: membership.id,

    teamId: membership.teamId,

    season: membership.season,

    shirtNumber: membership.shirtNumber,

    preferredPosition: membership.preferredPosition,

    status: membership.status,

    joinedAt: membership.joinedAt,

    leftAt: membership.leftAt,
  };
}

// ==========================================
// GET COMBINED PLAYERS FOR A TEAM
// ==========================================

// Returns player identities combined with
// their memberships for a particular team
// and season.

export function getTeamPlayersFromMemberships(
  teamId: string,
  season: string,
  players: PlayerIdentity[],
  memberships: PlayerMembership[],
): TeamPlayer[] {
  const playerMap = new Map(players.map((player) => [player.id, player]));

  const teamMemberships = memberships.filter(
    (membership) =>
      membership.teamId === teamId && membership.season === season,
  );

  return teamMemberships.map((membership) => {
    const player = playerMap.get(membership.playerId);

    if (!player) {
      throw new Error(
        "A team membership references a missing player identity.",
      );
    }

    return combinePlayerMembership(player, membership);
  });
}

// ==========================================
// GET ALL MEMBERSHIPS FOR A PLAYER
// ==========================================

// Returns all current and historical
// memberships associated with a player.

export function getPlayerMemberships(
  playerId: string,
  memberships: PlayerMembership[],
): PlayerMembership[] {
  return memberships.filter((membership) => membership.playerId === playerId);
}
