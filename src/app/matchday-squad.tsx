import PermanentMatchReport from "../components/PermanentMatchReport";
import { useEffect, useState } from "react";

import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

import { useClubs } from "../context/ClubContext";
import { useFixtures } from "../context/FixtureContext";
import { useLiveMatches } from "../context/LiveMatchContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";

import { useAppTheme } from "../hooks/useAppTheme";

import type { AvailabilityStatus } from "../types";

const availabilityLabels: Record<AvailabilityStatus, string> = {
  available: "Available",
  unavailable: "Unavailable",
  unsure: "Unsure",
  awaiting_response: "Awaiting response",
};

const availabilityColours: Record<AvailabilityStatus, string> = {
  available: "#15803d",
  unavailable: "#dc2626",
  unsure: "#b45309",
  awaiting_response: "#64748b",
};

function LegacyMatchdaySquadScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    fixtureId: string;
  }>();

  const fixtureId =
    typeof params.fixtureId === "string" ? params.fixtureId : "";

  const { activeTeam } = useClubs();

  const { activePlayerAccount } = usePlayerAccounts();

  const { getFixtureById, getFixturePlayers } = useFixtures();

  const { getMatchByFixture, prepareMatch, saveMatchSquad } = useLiveMatches();

  const { theme } = useAppTheme(activeTeam?.clubId ?? null);

  const fixture = getFixtureById(fixtureId);

  const match = getMatchByFixture(fixtureId);

  const canManage = Boolean(
    __DEV__ &&
    !activePlayerAccount &&
    activeTeam &&
    activeTeam.status === "active" &&
    fixture &&
    fixture.teamId === activeTeam.id &&
    fixture.season === activeTeam.season,
  );

  const players = canManage && fixture ? getFixturePlayers(fixture.id) : [];

  const [selectedIds, setSelectedIds] = useState<string[]>(
    match?.squad.map((player) => player.membershipId) ?? [],
  );

  const [error, setError] = useState("");

  const [saved, setSaved] = useState(false);

  const locked = match?.status === "completed" || match?.status === "abandoned";

  const canSelect = canManage && !locked && fixture?.status === "scheduled";

  function togglePlayer(membershipId: string) {
    if (!canSelect) {
      return;
    }

    setError("");
    setSaved(false);

    setSelectedIds((current) =>
      current.includes(membershipId)
        ? current.filter((id) => id !== membershipId)
        : [...current, membershipId],
    );
  }

  function selectAvailable() {
    setError("");
    setSaved(false);

    setSelectedIds(
      players
        .filter((item) => item.status === "available")
        .map((item) => item.player.membershipId),
    );
  }

  function selectAll() {
    setError("");
    setSaved(false);

    setSelectedIds(players.map((item) => item.player.membershipId));
  }

  function clearSelection() {
    setError("");
    setSaved(false);
    setSelectedIds([]);
  }

  function saveSquad() {
    if (!fixture || !canSelect) {
      return;
    }

    setError("");
    setSaved(false);

    try {
      const currentMatch =
        getMatchByFixture(fixture.id) ??
        prepareMatch(fixture.id, {
          numberOfPeriods: 2,
          minutesPerPeriod: 30,
          rollingSubstitutions: true,
        });

      saveMatchSquad(currentMatch.id, selectedIds);

      setSaved(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save matchday squad.",
      );
    }
  }

  if (!canManage || !fixture) {
    return (
      <View style={styles.unavailable}>
        <Text style={styles.heading}>Match unavailable</Text>

        <Text style={styles.description}>
          Select a fixture from your active team.
        </Text>

        <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
          <Text style={styles.secondaryButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const sortedPlayers = [...players].sort(
    (a, b) =>
      (a.player.shirtNumber ?? 999) - (b.player.shirtNumber ?? 999) ||
      a.player.lastName.localeCompare(b.player.lastName),
  );

  const historicalPlayers =
    match?.squad.filter(
      (player) =>
        !players.some(
          (item) => item.player.membershipId === player.membershipId,
        ),
    ) ?? [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Matchday Squad</Text>

      <Text style={styles.fixtureTitle}>
        {activeTeam?.name} vs {fixture.opposition}
      </Text>

      <Text style={styles.description}>
        Select the players who are actually attending today&apos;s match.
      </Text>

      <View style={styles.summary}>
        <Text style={styles.selectedCount}>{selectedIds.length}</Text>

        <Text style={styles.summaryLabel}>Players selected</Text>
      </View>

      {canSelect && (
        <View style={styles.shortcuts}>
          <Pressable style={styles.shortcutButton} onPress={selectAvailable}>
            <Text style={styles.shortcutText}>Available</Text>
          </Pressable>

          <Pressable style={styles.shortcutButton} onPress={selectAll}>
            <Text style={styles.shortcutText}>Select All</Text>
          </Pressable>

          <Pressable style={styles.shortcutButton} onPress={clearSelection}>
            <Text style={styles.shortcutText}>Clear All</Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.sectionHeading}>Registered Players</Text>

      <Text style={styles.description}>
        Availability is a guide only. You can select any active player.
      </Text>

      {sortedPlayers.length === 0 && (
        <Text style={styles.description}>No active registered players.</Text>
      )}

      {sortedPlayers.map((item) => {
        const player = item.player;

        const selected = selectedIds.includes(player.membershipId);

        return (
          <Pressable
            key={player.membershipId}
            disabled={!canSelect}
            accessibilityRole="checkbox"
            accessibilityState={{
              checked: selected,
              disabled: !canSelect,
            }}
            onPress={() => togglePlayer(player.membershipId)}
            style={[styles.playerCard, selected && styles.selectedPlayerCard]}
          >
            <View style={styles.shirtNumber}>
              <Text style={styles.shirtText}>{player.shirtNumber ?? "–"}</Text>
            </View>

            <View style={styles.playerInfo}>
              <Text style={styles.playerName}>
                {player.firstName} {player.lastName}
              </Text>

              <Text
                style={[
                  styles.availability,
                  {
                    color: availabilityColours[item.status],
                  },
                ]}
              >
                {availabilityLabels[item.status]}
              </Text>

              {item.requiresReconfirmation && (
                <Text style={styles.smallText}>Reconfirmation required</Text>
              )}
            </View>

            <View style={[styles.checkbox, selected && styles.checkedBox]}>
              {selected && <Text style={styles.checkmark}>✓</Text>}
            </View>
          </Pressable>
        );
      })}

      {historicalPlayers.length > 0 && (
        <>
          <Text style={styles.sectionHeading}>Previously Selected Players</Text>

          {historicalPlayers.map((player) => {
            const selected = selectedIds.includes(player.membershipId);

            return (
              <Pressable
                key={player.membershipId}
                disabled={!canSelect}
                onPress={() => togglePlayer(player.membershipId)}
                style={[
                  styles.playerCard,
                  selected && styles.selectedPlayerCard,
                ]}
              >
                <View style={styles.playerInfo}>
                  <Text style={styles.playerName}>
                    {player.firstName} {player.lastName}
                  </Text>

                  <Text style={styles.smallText}>
                    No longer an active team player
                  </Text>
                </View>

                <Text style={styles.playerName}>{selected ? "✓" : "○"}</Text>
              </Pressable>
            );
          })}
        </>
      )}

      {error !== "" && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {saved && (
        <View style={styles.successBox}>
          <Text style={styles.successText}>
            Matchday squad saved successfully.
          </Text>
        </View>
      )}

      {locked && (
        <Text style={styles.description}>This matchday squad is locked.</Text>
      )}

      {canSelect && (
        <Pressable
          style={[
            styles.saveButton,
            {
              backgroundColor: theme.primary,
            },
          ]}
          onPress={saveSquad}
        >
          <Text style={styles.saveButtonText}>
            Save Matchday Squad ({selectedIds.length})
          </Text>
        </Pressable>
      )}

      <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
        <Text style={styles.secondaryButtonText}>Back to Fixture</Text>
      </Pressable>
    </ScrollView>
  );
}


type PermanentPlayer = { membership_id: string; first_name: string; last_name: string; shirt_number: number | null; position: string | null; availability: string; selected: boolean };
type PermanentSquad = { match_status?: string; squad_confirmed: boolean; squad_confirmed_at: string | null; can_confirm_squad: boolean; can_open_live_reporting: boolean; selection_opens_at: string; opposition: string; kickoff_at: string; schedule_version: number; match_updated_at: string | null; editable: boolean; players: PermanentPlayer[] };
export default function MatchdaySquadScreen() {
  const { teamId, fixtureId, viewReport } = useLocalSearchParams<{teamId?: string; fixtureId?: string; viewReport?: string}>();
  if (typeof teamId === "string" && teamId) return <PermanentGate viewReport={viewReport === "1"} teamId={teamId} fixtureId={typeof fixtureId === "string" ? fixtureId : ""}/>;
  return <LegacyMatchdaySquadScreen/>;
}
function PermanentGate({teamId, fixtureId, viewReport}: {teamId:string; fixtureId:string; viewReport:boolean}) {
  const {user, session, isLoading, isPasswordRecovery} = useAuth();
  if (isLoading) return <ActivityIndicator/>;
  if (!user || !session) return <Redirect href="/sign-in"/>;
  if (isPasswordRecovery) return <Redirect href="/reset-password"/>;
  return <PermanentSquadScreen viewReport={viewReport} key={`${user.id}:${teamId}:${fixtureId}:${viewReport}`} teamId={teamId} fixtureId={fixtureId}/>;
}
function PermanentSquadScreen({teamId, fixtureId, viewReport}: {teamId:string; fixtureId:string; viewReport:boolean}) {
  const router = useRouter();
  const {theme} = useAppTheme();
  const [data,setData] = useState<PermanentSquad|null>(null);
  const [selectedIds,setSelectedIds] = useState<string[]>([]);
  const [error,setError] = useState("");
  const [saved,setSaved] = useState(false);
  const [busy,setBusy] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [loadedAt,setLoadedAt] = useState(0);
  useEffect(()=>{
    let current = true;
    async function load(){
      const result = await supabase.rpc("pba_staff_matchday_squad",{p_team_id:teamId,p_fixture_id:fixtureId});
      if (!current) return;
      if (result.error) {setError(result.error.message);return;}
      const next = result.data as PermanentSquad;
      setLoadedAt(Date.now());setData(next);setSelectedIds(next.players.filter(p=>p.selected).map(p=>p.membership_id));
    }
    void load().catch(e=>{if(current)setError(e instanceof Error?e.message:"Unable to load squad.");});
    return ()=>{current=false;};
  },[teamId,fixtureId,attempt]);
  const canSelect = Boolean(data?.editable && !busy);
  const persistedIds = data?.players.filter(p=>p.selected).map(p=>p.membership_id) ?? [];
  const dirty = selectedIds.length !== persistedIds.length || selectedIds.some(id=>!persistedIds.includes(id));
  const canConfirm = Boolean(data?.can_confirm_squad && !dirty && !busy);
  const canReport = Boolean((data?.can_open_live_reporting || (data?.squad_confirmed && (data.match_status === "completed" || new Date(data.kickoff_at).getTime() <= loadedAt))) && !dirty && !busy);
  const [reportPreview,setReportPreview] = useState(viewReport);
  async function confirmSquad(){
    if(!data || !canConfirm)return;
    setBusy(true);setError("");setSaved(false);
    try {
      const result=await supabase.rpc("pba_staff_confirm_matchday_squad",{p_team_id:teamId,p_fixture_id:fixtureId,p_expected_version:data.schedule_version,p_expected_match_updated_at:data.match_updated_at});
      if(result.error)throw new Error(result.error.message);
      const refreshed=await supabase.rpc("pba_staff_matchday_squad",{p_team_id:teamId,p_fixture_id:fixtureId});
      if(refreshed.error)throw new Error("Confirmation submitted, but refresh failed. Please refresh the squad.");
      const next=refreshed.data as PermanentSquad;
      setLoadedAt(Date.now());setData(next);setSelectedIds(next.players.filter(p=>p.selected).map(p=>p.membership_id));
    }catch(e){setData(null);setError(e instanceof Error?e.message:"Unable to confirm squad.");}finally{setBusy(false);}
  }
  function choose(ids:string[]){if(!canSelect)return;setSelectedIds(ids);setReportPreview(false);setSaved(false);setError("");}
  async function saveSquad(){
    if(!data || !canSelect || !dirty)return;
    setBusy(true);setError("");setSaved(false);
    try {
      const result=await supabase.rpc("pba_staff_save_matchday_squad",{p_team_id:teamId,p_fixture_id:fixtureId,p_membership_ids:selectedIds,p_expected_version:data.schedule_version,p_expected_match_updated_at:data.match_updated_at});
      if(result.error)throw new Error(result.error.message);
      const refreshed=await supabase.rpc("pba_staff_matchday_squad",{p_team_id:teamId,p_fixture_id:fixtureId});
      if(refreshed.error){setData(null);throw new Error("Squad saved, but refresh failed. Please reload.");}
      const next=refreshed.data as PermanentSquad;
      setLoadedAt(Date.now());setData(next);setSelectedIds(next.players.filter(p=>p.selected).map(p=>p.membership_id));setSaved(true);
    }catch(e){setError(e instanceof Error?e.message:"Unable to save squad.");}finally{setBusy(false);}
  }
  function reload(){setReportPreview(false);setData(null);setError("");setSaved(false);setAttempt(a=>a+1);}
  if(reportPreview) return <PermanentMatchReport teamId={teamId} fixtureId={fixtureId} onClose={reload} onBackToFixtures={()=>router.dismissTo({pathname:"/fixtures",params:{teamId}})}/>;
  return <ScrollView style={[styles.screen,{backgroundColor:theme.background}]} contentContainerStyle={styles.content}>
    <Text style={[styles.heading,{color:theme.text}]}>Matchday Squad</Text>
    {!data&&!error&&<ActivityIndicator/>}
    {data&&<>
      <Text style={[styles.fixtureTitle,{color:theme.text}]}>vs {data.opposition}</Text>
      <View style={[styles.summary,{backgroundColor:theme.surface,borderColor:theme.border,gap:4}]}><Text style={{color:theme.text,fontSize:18,fontWeight:"700"}}>{new Date(data.kickoff_at).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Europe/London"})}</Text><Text style={{color:theme.secondaryText}}>KICK-OFF</Text><Text style={{color:theme.primary,fontSize:28,fontWeight:"800"}}>{new Date(data.kickoff_at).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/London"})}</Text></View>
      <Text style={[styles.description,{color:theme.secondaryText}]}>{data.editable?"Select the players attending today’s match.":"Squad selection is available only on matchday."}</Text>
      <View style={[styles.summary,{backgroundColor:theme.surface,borderColor:theme.border}]}><Text style={[styles.selectedCount,{color:theme.success}]}>{selectedIds.length}</Text><Text style={{color:theme.secondaryText}}>Players selected</Text></View>
      {canSelect&&<View style={styles.shortcuts}>{[{label:"Available",ids:data.players.filter(p=>p.availability==="available").map(p=>p.membership_id)},{label:"Select All",ids:data.players.map(p=>p.membership_id)},{label:"Clear All",ids:[]}].map(o=><Pressable key={o.label} style={[styles.shortcutButton,{backgroundColor:theme.surface,borderColor:theme.border}]} onPress={()=>choose(o.ids)}><Text style={[styles.shortcutText,{color:theme.text}]}>{o.label}</Text></Pressable>)}</View>}
      <Text style={[styles.sectionHeading,{color:theme.text}]}>Squad Players</Text>
      <Text style={[styles.description,{color:theme.secondaryText}]}>Availability is a guide only. You can select any active player.</Text>
      {!data.players.length&&<Text style={{color:theme.secondaryText}}>No active players.</Text>}
      {data.players.map(p=>{const selected=selectedIds.includes(p.membership_id);return <Pressable key={p.membership_id} disabled={!canSelect} accessibilityRole="checkbox" accessibilityState={{checked:selected,disabled:!canSelect}} onPress={()=>choose(selected?selectedIds.filter(id=>id!==p.membership_id):[...selectedIds,p.membership_id])} style={[styles.playerCard,{backgroundColor:selected?theme.successBackground:theme.surface,borderColor:selected?theme.success:theme.border}]}><View style={[styles.shirtNumber,{backgroundColor:theme.surfaceSecondary}]}><Text style={[styles.shirtText,{color:theme.text}]}>{p.shirt_number??"–"}</Text></View><View style={styles.playerInfo}><Text style={[styles.playerName,{color:theme.text}]}>{p.first_name} {p.last_name}</Text><Text style={[styles.availability,{color:p.availability==="available"?theme.success:p.availability==="unavailable"?theme.danger:p.availability==="unsure"?theme.warning:theme.secondaryText}]}>{p.availability==="available"?"Available":p.availability==="unavailable"?"Unavailable":p.availability==="unsure"?"Unsure":"No response"}</Text></View><View style={[styles.checkbox,selected&&styles.checkedBox]}>{selected&&<Text style={styles.checkmark}>✓</Text>}</View></Pressable>;})}
      {!data.editable&&<Text style={{color:theme.secondaryText}}>{data.selection_opens_at && new Date(data.selection_opens_at).getTime()>loadedAt ? `Squad selection opens on ${new Date(data.selection_opens_at).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",timeZone:"Europe/London"})} at 00:00 (UK time). Refresh on matchday.` : "This matchday squad is locked."}</Text>}
      {data.editable&&<Pressable disabled={!canSelect||!dirty} style={[styles.saveButton,{backgroundColor:theme.primary,opacity:canSelect&&dirty?1:0.5}]} onPress={()=>void saveSquad()}><Text style={[styles.saveButtonText,{color:theme.onPrimary}]}>{busy?"Saving…":`Save Matchday Squad (${selectedIds.length})`}</Text></Pressable>}
      <View style={[styles.summary,{backgroundColor:theme.surface,borderColor:theme.border,gap:8}]}>
        <Text style={{color:data.squad_confirmed&&!dirty?theme.success:theme.text,fontWeight:"700",fontSize:16}}>{dirty?"Unsaved squad changes":data.squad_confirmed?"Matchday squad confirmed":persistedIds.length?"Saved squad — awaiting confirmation":"No saved players"}</Text>
        {dirty&&<Text style={{color:theme.secondaryText}}>Save your changes before confirming or opening live reporting.</Text>}
        {data.editable&&!data.squad_confirmed&&<Pressable disabled={!canConfirm} style={[styles.saveButton,{backgroundColor:theme.primary,opacity:canConfirm?1:0.5,alignSelf:"stretch"}]} onPress={()=>void confirmSquad()}><Text style={[styles.saveButtonText,{color:theme.onPrimary}]}>Confirm Matchday Squad</Text></Pressable>}
        {canReport&&<Pressable style={[styles.saveButton,{backgroundColor:theme.primary,alignSelf:"stretch"}]} onPress={()=>setReportPreview(true)}><Text style={[styles.saveButtonText,{color:theme.onPrimary}]}>Match Reporting</Text></Pressable>}

      </View>
    </>}
    {!!error&&<Text style={{color:theme.danger}}>{error}</Text>}
    {saved&&<Text style={{color:theme.success}}>Matchday squad saved successfully.</Text>}
    <Pressable disabled={busy} style={[styles.secondaryButton,{borderColor:theme.border}]} onPress={reload}><Text style={[styles.secondaryButtonText,{color:theme.text}]}>Refresh Squad</Text></Pressable>
    <Pressable disabled={busy} style={[styles.secondaryButton,{borderColor:theme.border}]} onPress={()=>router.dismissTo({pathname:"/fixtures",params:{teamId}})}><Text style={[styles.secondaryButtonText,{color:theme.text}]}>Back to Fixtures</Text></Pressable>
  </ScrollView>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },

  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 12,
  },

  unavailable: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
    gap: 16,
  },

  heading: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0f172a",
  },

  fixtureTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#334155",
  },

  description: {
    fontSize: 14,
    color: "#64748b",
    lineHeight: 21,
  },

  summary: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 20,
    alignItems: "center",
  },

  selectedCount: {
    fontSize: 38,
    fontWeight: "800",
    color: "#15803d",
  },

  summaryLabel: {
    fontSize: 14,
    color: "#64748b",
  },

  shortcuts: {
    flexDirection: "row",
    gap: 8,
  },

  shortcutButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    alignItems: "center",
  },

  shortcutText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },

  sectionHeading: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 10,
  },

  playerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },

  selectedPlayerCard: {
    borderColor: "#16a34a",
    backgroundColor: "#f0fdf4",
  },

  shirtNumber: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
  },

  shirtText: {
    fontSize: 17,
    fontWeight: "800",
    color: "#334155",
  },

  playerInfo: {
    flex: 1,
    gap: 4,
  },

  playerName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },

  availability: {
    fontSize: 13,
    fontWeight: "600",
  },

  smallText: {
    fontSize: 12,
    color: "#64748b",
  },

  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#cbd5e1",
    alignItems: "center",
    justifyContent: "center",
  },

  checkedBox: {
    backgroundColor: "#16a34a",
    borderColor: "#16a34a",
  },

  checkmark: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 16,
  },

  saveButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },

  saveButtonText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 16,
  },

  secondaryButton: {
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
  },

  secondaryButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
  },

  errorBox: {
    backgroundColor: "#fef2f2",
    padding: 14,
    borderRadius: 10,
  },

  errorText: {
    color: "#b91c1c",
    fontSize: 14,
  },

  successBox: {
    backgroundColor: "#dcfce7",
    padding: 14,
    borderRadius: 10,
  },

  successText: {
    color: "#166534",
    fontSize: 14,
    fontWeight: "600",
  },
});
