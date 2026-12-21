import { useState } from "react";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { usePlayers } from "../context/PlayerContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { useFixtures } from "../context/FixtureContext";
import { useLiveMatches } from "../context/LiveMatchContext";
import { getPublishedMatchVotingSummary } from "../lib/matchVoting";
import { useAppTheme } from "../hooks/useAppTheme";

export default function VotingLeaderboardScreen() {
  const router = useRouter();
  const { activeTeam, getTeamById } = useClubs();
  const { getActiveTeamPlayers, playerIdentities } = usePlayers();
  const { activePlayerAccount, getActiveAccountPlayers } = usePlayerAccounts();
  const fixtures = useFixtures();
  const live = useLiveMatches();
  const [selected, setSelected] = useState("");
  const accountFixtures = __DEV__ && activePlayerAccount ? fixtures.getAccountFixtures() : [];
  const linked = new Set(activePlayerAccount ? getActiveAccountPlayers(playerIdentities).map(p => p.id) : []);
  const teams = __DEV__ ? (activePlayerAccount ? [...new Set(accountFixtures.map(f => f.teamId))].map(getTeamById).filter(t => t && t.status === "active" && getActiveTeamPlayers(t.id).some(p => p.season === t.season && linked.has(p.id))) : activeTeam?.status === "active" ? [activeTeam] : []) : [];
  const team = teams.find(t => t?.id === selected) ?? teams[0];
  const { theme } = useAppTheme(team?.clubId ?? undefined);
  const text = {color: theme.text};
  const rows = new Map<string, {name:string; votes:number; awards:number}>();
  let matches = 0, votes = 0;
  if (team) {
    for (const p of getActiveTeamPlayers(team.id)) if (p.season === team.season) rows.set(p.membershipId,{name:`${p.firstName} ${p.lastName}`,votes:0,awards:0});
    const records = activePlayerAccount ? accountFixtures.filter(f => f.teamId === team.id && f.season === team.season).map(f => {const v = live.getAccountMatch(f.id); return v ? {match:v.match, summary:v.published} : null;}) : live.activeTeamMatches.map(m => ({match:m,summary:getPublishedMatchVotingSummary(m)}));
    const seen = new Set<string>();
    for (const record of records) {
      if (!record) continue;
      const {match,summary} = record;
      if (match.teamId !== team.id || match.season !== team.season || match.status !== "completed" || seen.has(match.fixtureId)) continue;
      seen.add(match.fixtureId);
      for (const p of match.squad) if (!rows.has(p.membershipId)) rows.set(p.membershipId,{name:`${p.firstName} ${p.lastName}`,votes:0,awards:0});
      if (!summary) continue;
      matches++; votes += summary.totalVotes;
      for (const p of summary.results) {
        const row = rows.get(p.membershipId);
        if (row) {row.votes += p.votes; row.awards += p.isWinner ? 1 : 0;}
      }
    }
  }
  const ranked = [...rows.entries()].sort((a,b) => b[1].votes-a[1].votes || a[1].name.localeCompare(b[1].name));
  return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={styles.content}>
    <Text style={[styles.title,text]}>Season Voting Leaderboard</Text>
    {teams.length > 1 && teams.map(t => t && <ActionButton key={t.id} label={t.name} variant={team?.id === t.id ? "primary" : "neutral"} onPress={() => setSelected(t.id)}/>)}
    {team ? <><Text style={text}>{team.name} · {team.season}</Text>
      <View style={[styles.panel,{borderColor:theme.border}]}><Text style={text}>{matches} published matches · {votes} total votes · {rows.size} players</Text><Text style={text}>Every published vote counts. Manager selections are separate.</Text></View>
      {!votes && <Text style={text}>No published votes yet.</Text>}
      <View style={[styles.panel,{borderColor:theme.border}]}>
        <View style={styles.row}><Text style={[styles.rank,text]}>Rank</Text><Text style={[styles.name,text]}>Player</Text><Text style={[styles.number,text]}>Votes</Text><Text style={[styles.number,text]}>POTM</Text></View>
        {ranked.map(([id,p]) => <View key={id} style={[styles.row,{borderTopWidth:1,borderColor:theme.border}]}><Text style={[styles.rank,text]}>{p.votes ? ranked.findIndex(([,r]) => r.votes === p.votes)+1 : "–"}</Text><Text style={[styles.name,text]}>{p.name}</Text><Text style={[styles.number,text]}>{p.votes}</Text><Text style={[styles.number,text]}>{p.awards}</Text></View>)}
      </View></> : <Text style={text}>No authorised team with season fixtures is available.</Text>}
    <ActionButton label="Back" variant="neutral" onPress={() => router.back()}/>
  </ScrollView>;
}
const styles = StyleSheet.create({content:{padding:16,gap:14,width:"100%",maxWidth:800,alignSelf:"center"},title:{fontSize:24,fontWeight:"700"},panel:{borderWidth:1,borderRadius:12,padding:12,gap:8},row:{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:10},rank:{width:40},name:{flex:1,fontWeight:"600"},number:{width:48,textAlign:"right"}});
