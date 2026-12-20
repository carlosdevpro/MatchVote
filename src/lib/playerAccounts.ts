import type {
  PlayerAccount,
  PlayerAccountLink,
  PlayerIdentity,
} from "../types";

// ==========================================
// FIND PLAYER ACCOUNT
// ==========================================

export function findPlayerAccountById(
  accountId: string,
  accounts: PlayerAccount[],
): PlayerAccount | null {
  return accounts.find((account) => account.id === accountId) ?? null;
}

// ==========================================
// CHECK PLAYER ACCOUNT AUTHORITY
// ==========================================

// Only an active relationship grants authority
// within the development account model.
//
// Pending and revoked relationships do not
// grant access to a player identity.

export function canAccountManagePlayer(
  accountId: string,
  playerId: string,
  accounts: PlayerAccount[],
  accountLinks: PlayerAccountLink[],
  playerIdentities: PlayerIdentity[],
): boolean {
  const account = findPlayerAccountById(accountId, accounts);

  if (!account) {
    return false;
  }

  const playerExists = playerIdentities.some(
    (player) => player.id === playerId,
  );

  if (!playerExists) {
    return false;
  }

  return accountLinks.some(
    (link) =>
      link.accountId === accountId &&
      link.playerId === playerId &&
      link.status === "active" &&
      (link.relationship === "self" ||
        link.relationship === "parent" ||
        link.relationship === "guardian"),
  );
}

// ==========================================
// REQUIRE PLAYER ACCOUNT AUTHORITY
// ==========================================

// Stops an operation when the account is not
// authorised to manage the selected player.

export function requirePlayerAccountAuthority(
  accountId: string,
  playerId: string,
  accounts: PlayerAccount[],
  accountLinks: PlayerAccountLink[],
  playerIdentities: PlayerIdentity[],
): void {
  if (
    !canAccountManagePlayer(
      accountId,
      playerId,
      accounts,
      accountLinks,
      playerIdentities,
    )
  ) {
    throw new Error(
      "This account is not authorised to manage the selected player.",
    );
  }
}

// ==========================================
// GET AUTHORISED PLAYER IDENTITIES
// ==========================================

// Returns only players that the selected
// account is authorised to manage.
//
// Each global identity is returned once,
// even if multiple active links exist.

export function getAccountPlayerIdentities(
  accountId: string,
  accounts: PlayerAccount[],
  accountLinks: PlayerAccountLink[],
  playerIdentities: PlayerIdentity[],
): PlayerIdentity[] {
  return playerIdentities.filter((player) =>
    canAccountManagePlayer(
      accountId,
      player.id,
      accounts,
      accountLinks,
      playerIdentities,
    ),
  );
}
