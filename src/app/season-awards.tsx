import { useState } from "react";
import { usePlayers } from "../context/PlayerContext";
import { ScrollView, Text, View, StyleSheet, TextInput } from "react-native";
import { useRouter } from "expo-router";
import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { useLiveMatches } from "../context/LiveMatchContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { getPublishedMatchVotingSummary } from "../lib/matchVoting";

type ManualAward = { id:string; title:string; winnerId:string; winnerName:string };
const manualAwards = new Map<string, ManualAward[]>();
export default function SeasonAwardsScreen() {
  const router = useRouter();
  const { activeTeam } = useClubs();
  const { activePlayerAccount } = usePlayerAccounts();
  const live = useLiveMatches();
  const { theme } = useAppTheme(activeTeam?.clubId ?? undefined);
  const allowed = __DEV__ && !activePlayerAccount && activeTeam?.status === "active";
  const { getActiveTeamPlayers } = usePlayers();
  const [, refresh] = useState(0);
  const [custom, setCustom] = useState("");
  const [editing, setEditing] = useState("");
  const scope = activeTeam ? `${activeTeam.id}:${activeTeam.season}` : "";
  const roster = allowed && activeTeam ? getActiveTeamPlayers(activeTeam.id).filter(p=>p.season===activeTeam.season) : [];
  const records = allowed ? manualAwards.get(scope) ?? [{id:"manager",title:"Manager's Player of the Season",winnerId:"",winnerName:""},{id:"improved",title:"Most Improved Player",winnerId:"",winnerName:""}] : [];
  function saveRecords(next:ManualAward[]) { if (!allowed) return; manualAwards.set(scope,next); refresh(n=>n+1); }
  function addCustom() { const title=custom.trim(); if(!title || records.some(a=>a.title.toLowerCase()===title.toLowerCase())) return; saveRecords([...records,{id:`custom-${Date.now()}`,title,winnerId:"",winnerName:""}]); setCustom(""); }
  const totals = allowed ? live.getActiveTeamStatistics() : [];
  const votes = new Map<string, { name: string; value: number }>();
  const seen = new Set<string>();
  if (allowed && activeTeam) for (const match of live.activeTeamMatches) {
    if (match.teamId !== activeTeam.id || match.season !== activeTeam.season || match.status !== "completed" || seen.has(match.fixtureId)) continue;
    seen.add(match.fixtureId);
    const summary = getPublishedMatchVotingSummary(match);
    if (!summary) continue;
    for (const p of summary.results) {
      const previous = votes.get(p.membershipId);
      votes.set(p.membershipId, { name: `${p.firstName} ${p.lastName}`, value: (previous?.value ?? 0) + p.votes });
    }
  }
  const metrics = [
    ["goals", "Golden Boot", "Goals scored", "⚽"],
    ["assists", "Playmaker Award", "Assists", "🎯"],
    ["playerOfTheMatchAwards", "Most Voted Player of the Match Awards", "Voted POTM awards", "🏅"],
    ["managerPlayerOfTheMatchAwards", "Most Manager's Player of the Match Awards", "Manager POTM awards", "🏅"],
  ] as const;
  const awards: {title:string;unit:string;icon:string;entries:{name:string;value:number}[]}[] = metrics.map(([key,title,unit,icon]) => ({title,unit,icon,entries:totals.map(p=>({name:`${p.firstName} ${p.lastName}`,value:p[key]}))}));
  awards.splice(2,0,{title:"Most Season Votes",unit:"Published votes",icon:"🗳️",entries:[...votes.values()]});
  const text = {color:theme.text};
  return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={styles.content}>
    <Text style={[styles.title,text]}>Season Awards</Text>
    {allowed ? <>
      <Text style={text}>{activeTeam?.name} · {activeTeam?.season}</Text>
      <Text style={[styles.heading,text]}>Main Season Awards</Text>
      <View style={[styles.card,{borderColor:theme.border}]}><Text style={[styles.heading,text]}>Players' Player of the Season</Text><ActionButton label="Manage Players' Player Voting" variant="primary" onPress={()=>router.push("/season-award-voting")}/></View>
      {records.map(a=><View key={a.id} style={[styles.card,{borderColor:theme.border}]}>
        <Text style={[styles.heading,text]}>{a.title}</Text><Text style={text}>{a.winnerName ? `Private selection: ${a.winnerName}` : "No winner selected"}</Text>
        <ActionButton label={editing===scope+a.id?"Cancel":a.winnerId?"Change Winner":"Select Winner"} variant="neutral" onPress={()=>setEditing(editing===scope+a.id?"":scope+a.id)}/>
        {editing===scope+a.id && roster.map(p=><ActionButton key={p.membershipId} label={`${p.firstName} ${p.lastName}`} variant="neutral" onPress={()=>{saveRecords(records.map(r=>r.id===a.id?{...r,winnerId:p.membershipId,winnerName:`${p.firstName} ${p.lastName}`}:r));setEditing("");}}/>)}
      </View>)}
      <View style={[styles.card,{borderColor:theme.border}]}><Text style={[styles.heading,text]}>Custom Awards</Text><TextInput style={[text,{borderWidth:1,borderColor:theme.border,padding:10,borderRadius:8}]} placeholder="Award name" value={custom} onChangeText={setCustom}/><ActionButton label="Create Custom Award" variant="neutral" onPress={addCustom}/></View>
      <Text style={[styles.heading,text]}>Automatic Season Awards</Text>
      <Text style={text}>Current leaders, not final awards. Updated from completed matches and published match votes.</Text>
      {awards.map(a=>{
        const highest = Math.max(0,...a.entries.map(p=>p.value));
        const winners = highest > 0 ? a.entries.filter(p=>p.value===highest).sort((a,b)=>a.name.localeCompare(b.name)) : [];
        return <View key={a.title} style={[styles.card,{borderColor:theme.border}]}>
          <Text style={[styles.heading,text]}>{a.icon} {a.title}</Text>
          {winners.length ? <><Text style={text}>{winners.length>1?"Joint leaders":"Current leader"}</Text>{winners.map((p,i)=><Text key={i} style={[styles.winner,text]}>{p.name}</Text>)}<Text style={text}>{highest} · {a.unit}</Text></> : <Text style={text}>No qualifying results yet.</Text>}
        </View>;
      })}
      <View style={[styles.card,{borderColor:theme.border}]}><Text style={[styles.heading,text]}>Presentation Mode</Text><Text style={text}>Coming soon — controlled winner reveals for your awards evening.</Text></View>
    </> : <Text style={text}>Select an active team in manager mode.</Text>}
    <ActionButton label="Back" variant="neutral" onPress={()=>router.back()}/>
  </ScrollView>;
}
const styles=StyleSheet.create({content:{padding:16,gap:14,paddingBottom:40,width:"100%",maxWidth:800,alignSelf:"center"},title:{fontSize:28,fontWeight:"700"},heading:{fontSize:20,fontWeight:"700"},winner:{fontSize:24,fontWeight:"700"},card:{borderWidth:1,borderRadius:14,padding:16,gap:8}});
