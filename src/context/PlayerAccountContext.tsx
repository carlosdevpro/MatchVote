import { createContext, useContext, useState, type ReactNode } from "react";

import {
  demoPlayerAccountLinks,
  demoPlayerAccounts,
} from "../constants/devDemoData";

import type {
  PlayerAccount,
  PlayerAccountLink,
  PlayerIdentity,
} from "../types";

import {
  canAccountManagePlayer,
  findPlayerAccountById,
  getAccountPlayerIdentities,
  requirePlayerAccountAuthority,
} from "../lib/playerAccounts";

// ==========================================
// PLAYER ACCOUNT CONTEXT TYPES
// ==========================================

interface PlayerAccountContextValue {
  playerAccounts: PlayerAccount[];

  playerAccountLinks: PlayerAccountLink[];

  activePlayerAccount: PlayerAccount | null;

  selectPlayerAccount: (accountId: string) => void;

  clearPlayerAccount: () => void;

  canActiveAccountManagePlayer: (
    playerId: string,
    playerIdentities: PlayerIdentity[],
  ) => boolean;

  requireActiveAccountAuthority: (
    playerId: string,
    playerIdentities: PlayerIdentity[],
  ) => void;

  getActiveAccountPlayers: (
    playerIdentities: PlayerIdentity[],
  ) => PlayerIdentity[];
}

// ==========================================
// CREATE PLAYER ACCOUNT CONTEXT
// ==========================================

const PlayerAccountContext = createContext<
  PlayerAccountContextValue | undefined
>(undefined);

// ==========================================
// PLAYER ACCOUNT PROVIDER
// ==========================================

export function PlayerAccountProvider({ children }: { children: ReactNode }) {
  // Temporary fictional development accounts.
  // Real authentication will be introduced later.

  const playerAccounts = demoPlayerAccounts;

  const playerAccountLinks = demoPlayerAccountLinks;

  // No account is selected when the app starts.

  const [activePlayerAccountId, setActivePlayerAccountId] = useState<
    string | null
  >(null);

  const activePlayerAccount =
    activePlayerAccountId === null
      ? null
      : findPlayerAccountById(activePlayerAccountId, playerAccounts);

  // ==========================================
  // SELECT PLAYER ACCOUNT
  // ==========================================

  function selectPlayerAccount(accountId: string): void {
    const account = findPlayerAccountById(accountId, playerAccounts);

    if (!account) {
      throw new Error("The selected player account does not exist.");
    }

    setActivePlayerAccountId(account.id);
  }

  // ==========================================
  // CLEAR PLAYER ACCOUNT
  // ==========================================

  function clearPlayerAccount(): void {
    setActivePlayerAccountId(null);
  }

  // ==========================================
  // CHECK ACTIVE ACCOUNT AUTHORITY
  // ==========================================

  function canActiveAccountManagePlayer(
    playerId: string,
    playerIdentities: PlayerIdentity[],
  ): boolean {
    if (!activePlayerAccount) {
      return false;
    }

    return canAccountManagePlayer(
      activePlayerAccount.id,
      playerId,
      playerAccounts,
      playerAccountLinks,
      playerIdentities,
    );
  }

  // ==========================================
  // REQUIRE ACTIVE ACCOUNT AUTHORITY
  // ==========================================

  function requireActiveAccountAuthority(
    playerId: string,
    playerIdentities: PlayerIdentity[],
  ): void {
    if (!activePlayerAccount) {
      throw new Error("Select an authorised player account.");
    }

    requirePlayerAccountAuthority(
      activePlayerAccount.id,
      playerId,
      playerAccounts,
      playerAccountLinks,
      playerIdentities,
    );
  }

  // ==========================================
  // GET ACTIVE ACCOUNT PLAYERS
  // ==========================================

  function getActiveAccountPlayers(
    playerIdentities: PlayerIdentity[],
  ): PlayerIdentity[] {
    if (!activePlayerAccount) {
      return [];
    }

    return getAccountPlayerIdentities(
      activePlayerAccount.id,
      playerAccounts,
      playerAccountLinks,
      playerIdentities,
    );
  }

  // ==========================================
  // PROVIDER VALUE
  // ==========================================

  return (
    <PlayerAccountContext.Provider
      value={{
        playerAccounts,
        playerAccountLinks,
        activePlayerAccount,
        selectPlayerAccount,
        clearPlayerAccount,
        canActiveAccountManagePlayer,
        requireActiveAccountAuthority,
        getActiveAccountPlayers,
      }}
    >
      {children}
    </PlayerAccountContext.Provider>
  );
}

// ==========================================
// USE PLAYER ACCOUNT CONTEXT
// ==========================================

export function usePlayerAccounts() {
  const context = useContext(PlayerAccountContext);

  if (!context) {
    throw new Error(
      "usePlayerAccounts must be used within a PlayerAccountProvider.",
    );
  }

  return context;
}
