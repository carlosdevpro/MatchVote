import { useState } from "react";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { usePlayers } from "../context/PlayerContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { useLiveMatches } from "../context/LiveMatchContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { createEmptyPlayerStatistics } from "../lib/matchStatistics";
import { getMatchScore } from "../lib/liveMatches";

const metrics = [
  ["appearances", "Appearances"], ["goals", "Goals"], ["assists", "Assists"],
  ["playerOfTheMatchAwards", "Voted POTM"], ["managerPlayerOfTheMatchAwards", "Manager POTM"],
  ["penaltiesScored", "Penalties scored"], ["penaltiesMissed", "Penalties missed"],
  ["ownGoals", "Own goals"], ["yellowCards", "Yellow cards"], ["redCards", "Red cards"],
] as const;
type Metric = typeof metrics[number][0];

export default function TeamStatisticsScreen() {
  const router = useRouter();
  const { activeTeam } = useClubs();
  const { activePlayerAccount } = usePlayerAccounts();
  const { getActiveTeamPlayers } = usePlayers();
  const { getActiveTeamStatistics, activeTeamMatches } = useLiveMatches();
  const { theme } = useAppTheme(activeTeam?.clubId ?? undefined);
  const [sort, setSort] = useState<Metric>("appearances");
  const [ascending, setAscending] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const allowed = __DEV__ && !activePlayerAccount && activeTeam?.status === "active";
  const totals = allowed ? getActiveTeamStatistics() : [];
  const players = allowed && activeTeam ? getActiveTeamPlayers(activeTeam.id).filter(p => p.season === activeTeam.season) : [];
  const rows = [...totals, ...players.filter(p => !totals.some(t => t.membershipId === p.membershipId)).map(p => ({ ...createEmptyPlayerStatistics(), membershipId: p.membershipId, firstName: p.firstName, lastName: p.lastName }))];
  rows.sort((a,b) => (ascending ? a[sort]-b[sort] : b[sort]-a[sort]) || a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
  const seen = new Set<string>();
  let played=0, won=0, drawn=0, lost=0, gf=0, ga=0;
  if (allowed && activeTeam) for (const match of activeTeamMatches) {
    if (match.teamId !== activeTeam.id || match.season !== activeTeam.season || match.status !== "completed" || seen.has(match.fixtureId)) continue;
    seen.add(match.fixtureId);
    const score = getMatchScore(match);
    played++; gf += score.teamGoals; ga += score.oppositionGoals;
    if (score.teamGoals > score.oppositionGoals) won++;
    else if (score.teamGoals === score.oppositionGoals) drawn++;
    else lost++;
  }
  const text = {color:theme.text};
  const panel = {borderColor:theme.border};
  const summary = [["Played",played],["Won",won],["Drawn",drawn],["Lost",lost],["Goals for",gf],["Goals against",ga],["Goal difference",gf-ga],["Win rate",played ? `${Math.round(won/played*100)}%` : "–"]] as const;
  return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={styles.content}>
    <Text style={[styles.title,text]}>Season Statistics</Text>
    <Text style={text}>{allowed ? `${activeTeam?.name} · ${activeTeam?.season}` : "Select an active team in manager mode."}</Text>
    {allowed && <>
      <Text style={[styles.heading,text]}>Team Performance</Text>
      <View style={styles.grid}>{summary.map(([label,value]) => <View key={label} style={[styles.tile,panel]}><Text style={[styles.value,text]}>{value}</Text><Text style={text}>{label}</Text></View>)}</View>
      {!played && <Text style={text}>No completed matches yet. Statistics will appear automatically after full time.</Text>}
      <Text style={[styles.heading,text]}>Player Performance</Text>
      <Text style={text}>All selected matchday players receive one appearance. Awards count after publication.</Text>
      <View style={[styles.card,panel]}>
        <Text style={[styles.name,text]}>Sort by</Text>
        <View style={styles.filters}>{metrics.map(([key,label]) => <View key={key} style={styles.filter}><ActionButton label={label} variant={sort===key?"primary":"neutral"} onPress={()=>{setSort(key);setAscending(false);}}/></View>)}</View>
        <ActionButton label={ascending?"Lowest first ↑":"Highest first ↓"} variant="neutral" onPress={()=>setAscending(v=>!v)}/>
      </View>
      <View style={[styles.card,panel]}>
        <View style={styles.row}><Text style={[styles.rank,text]}>#</Text><Text style={[styles.player,text]}>Player</Text><Text style={[styles.number,text]}>{metrics.find(([key])=>key===sort)?.[1]}</Text></View>
        {rows.map((p,i)=><View key={p.membershipId} style={[styles.playerRow,panel]}>
          <View style={styles.row}><Text style={[styles.rank,text]}>{p[sort] ? rows.findIndex(r=>r[sort]===p[sort])+1 : "–"}</Text><Text style={[styles.player,text]}>{p.firstName} {p.lastName}</Text><Text style={[styles.number,styles.name,text]}>{p[sort]}</Text></View>
          <ActionButton label={expanded===p.membershipId?"Hide player statistics":"View player statistics"} variant="neutral" onPress={()=>setExpanded(expanded===p.membershipId?null:p.membershipId)}/>
          {expanded===p.membershipId && <View style={styles.grid}>{metrics.map(([key,label])=><View key={key} style={[styles.tile,panel]}><Text style={[styles.name,text]}>{p[key]}</Text><Text style={text}>{label}</Text></View>)}</View>}
        </View>)}
        {!rows.length && <Text style={text}>No registered players yet.</Text>}
      </View>
      <Text style={text}>Disciplinary records are informational, not season awards. Completed matches only; all fixture types are included.</Text>
    </>}
    <ActionButton label="Back" onPress={()=>router.back()} variant="neutral"/>
  </ScrollView>;
}
const styles=StyleSheet.create({content:{padding:16,gap:16,paddingBottom:40,width:"100%",maxWidth:800,alignSelf:"center"},title:{fontSize:28,fontWeight:"700"},heading:{fontSize:22,fontWeight:"700"},name:{fontSize:16,fontWeight:"700"},value:{fontSize:26,fontWeight:"700"},grid:{flexDirection:"row",flexWrap:"wrap",gap:8},tile:{flexBasis:"47%",flexGrow:1,borderWidth:1,borderRadius:12,padding:12,gap:4},card:{borderWidth:1,borderRadius:14,padding:12,gap:12},filters:{flexDirection:"row",flexWrap:"wrap",gap:8},filter:{flexBasis:"47%",flexGrow:1},row:{flexDirection:"row",alignItems:"center",gap:8},rank:{width:30},player:{flex:1,fontWeight:"600"},number:{width:100,textAlign:"right"},playerRow:{borderTopWidth:1,paddingVertical:10,gap:8}});
