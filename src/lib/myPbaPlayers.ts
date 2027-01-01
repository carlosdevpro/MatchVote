import { supabase } from "./supabase";

// ==========================================
// PERMANENT PBA PLAYER IDENTITIES
// ==========================================

export type MyPbaPlayer = {
  player_id: string;
  first_name: string;
  last_name: string;
  registration_number: string | null;
  registration_status: string;
  relationship: string;
  account_link_status: string;
};

// ==========================================
// RETRIEVE AUTHORISED PLAYERS
// ==========================================

export async function getMyPbaPlayers(): Promise<MyPbaPlayer[]> {
  const { data, error } = await supabase.rpc(
    "get_my_pba_players"
  );

  if (error) throw error;

  if (!Array.isArray(data)) {
    throw new Error("Unable to retrieve player identities.");
  }

  const players = data as MyPbaPlayer[];

  const uniquePlayers = Array.from(
    new Map(
      players.map((player) => [
        player.player_id,
        player,
      ])
    ).values()
  );

  return uniquePlayers.sort(
    (a, b) =>
      a.last_name.localeCompare(b.last_name) ||
      a.first_name.localeCompare(b.first_name)
  );
}

// ==========================================
// RETRIEVE INDIVIDUAL AUTHORISED PLAYER
// ==========================================

export async function getMyPbaPlayer(
  playerId: string
): Promise<MyPbaPlayer | null> {
  const players = await getMyPbaPlayers();

  return (
    players.find(
      (player) => player.player_id === playerId
    ) ?? null
  );
}

export type MyPbaPlayerDetails = MyPbaPlayer & {
  date_of_birth: string | null;
};

export async function getMyPbaPlayerDetails(
  playerId: string
): Promise<MyPbaPlayerDetails | null> {
  const { data, error } = await supabase.rpc("get_my_pba_player_details", {
    p_player_id: playerId,
  });
  if (error) throw error;
  if (!Array.isArray(data) || data.length > 1) {
    throw new Error("Unable to retrieve player details.");
  }
  if (data.length === 0) return null;
  const player = data[0] as MyPbaPlayerDetails;
  if (player.player_id !== playerId) throw new Error("Unexpected player identity.");
  // Do not retain the photograph path until photograph access is implemented.
  return {
    player_id: player.player_id,
    first_name: player.first_name,
    last_name: player.last_name,
    registration_number: player.account_link_status === "active" ? player.registration_number : null,
    registration_status: player.registration_status,
    relationship: player.relationship,
    account_link_status: player.account_link_status,
    date_of_birth: player.account_link_status === "active" ? player.date_of_birth : null,
  };
}

// Interpret a database DATE as a calendar date, not a UTC timestamp.
export function getPlayerBirthDetails(value: string | null, today = new Date()) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  if (year < 1 || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  let age = today.getFullYear() - year;
  if (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)) age--;
  if (age < 0) return null;
  return { date: `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`, age };
}

// Application IDs are not player identity IDs. Keep these records separate.
export type PendingChild = {
  submission_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  relationship: string;
};

export async function getMyPendingChildren(): Promise<PendingChild[]> {
  const { data, error } = await supabase.rpc("get_my_pba_pending_children");
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error("Unable to retrieve pending registrations.");
  return data as PendingChild[];
}
