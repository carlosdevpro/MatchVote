// =====================================
// MATCHVOTE - SHARED TYPES
// =====================================

// Available user roles
export type Role = "manager" | "parent";

// Available voting states
export type VotingStatus = "waiting" | "open" | "closed" | "cancelled";

// Stores each parent's submitted vote
export type Votes = Record<string, string>;

// Available confirmation actions
export type Confirmation = "close" | "cancel" | "publish" | null;
