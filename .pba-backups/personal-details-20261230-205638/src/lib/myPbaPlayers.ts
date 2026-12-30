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
