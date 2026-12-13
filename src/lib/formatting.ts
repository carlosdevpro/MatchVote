// ==========================================
// MATCHVOTE TEXT FORMATTING UTILITIES
// ==========================================

// Shared formatting functions for use
// throughout the MatchVote application.

// ==========================================
// CAPITALISE WORDS
// ==========================================

// Capitalises the first letter of each word.
// Also supports hyphens and apostrophes.
//
// Existing capital letters are preserved.
// Spaces are retained while the user is typing.

export function capitaliseWords(value: string): string {
  return value.replace(
    /(^|[\s'’-])(\p{L})/gu,
    (_, separator: string, letter: string) => separator + letter.toUpperCase(),
  );
}

// ==========================================
// FORMAT NAMES BEFORE SAVING
// ==========================================

// Removes unnecessary spaces and ensures
// names are consistently formatted.

export function formatName(value: string): string {
  return capitaliseWords(value.trim().replace(/\s+/g, " "));
}

// ==========================================
// FORMAT JOINING CODES
// ==========================================

// Joining codes must always be uppercase
// and must not contain spaces.

export function formatJoiningCode(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

// Automatically format date input with slash separators.
// Supports both DD/MM/YYYY and MM/DD/YYYY.

export function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);

  if (digits.length <= 2) {
    return digits;
  }

  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }

  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}
