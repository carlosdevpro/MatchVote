import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View, Text, StyleSheet } from "react-native";
import ActionButton from "../components/ActionButton";
import { useFixtures } from "../context/FixtureContext";
import { useClubs } from "../context/ClubContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { useLiveMatches } from "../context/LiveMatchContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { getMatchScore, getMatchElapsedSeconds, formatMatchClock } from "../lib/liveMatches";
import { getMatchTimeline, getMatchEventLabel, getMatchPlayerName, formatMatchEventMinute } from "../lib/matchEvents";
import type { LiveMatch, Fixture, AvailabilityResponse } from "../types";

export default function PlayerFixturesScreen() {
  const router = useRouter();
  const { fixtureId } = useLocalSearchParams<{ fixtureId: string }>();
  const { activePlayerAccount } = usePlayerAccounts();
  const fixtures = useFixtures();
  const live = useLiveMatches();
  const { getTeamById } = useClubs();
  const { theme } = useAppTheme();
  const [selected, setSelected] = useState(typeof fixtureId === "string" ? fixtureId : "");
  const [filter, setFilter] = useState("All");
  const [choice, setChoice] = useState("");
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => { setChoice(""); setError(""); }, [selected, activePlayerAccount?.id]);
  const text = { color: theme.text };
  const panel = [styles.panel, { borderColor: theme.border, backgroundColor: theme.surface }];
  const button = (label: string, onPress: () => void, primary = false) => <ActionButton label={label} onPress={onPress} variant={primary ? "primary" : "neutral"} />;
  if (!__DEV__ || !activePlayerAccount) return <View style={styles.content}><Text style={text}>Select an authorised player account.</Text>{button("Return to Account", () => router.dismissTo("/player-account"))}</View>;
  const entries = fixtures.getAccountFixtures();
  const fixture = entries.find(item => item.id === selected);
  const view = fixture ? live.getAccountMatch(fixture.id) : null;
  // The account projection deliberately excludes raw voting records.
  const match: LiveMatch | null = view ? { ...view.match, votingSession: null } : null;
  const score = match ? getMatchScore(match) : null;
  const events = match ? getMatchTimeline(match).reverse() : [];
  const opposition = (type: string) => ["opposition_goal", "opposition_penalty_scored", "opposition_penalty_missed", "opposition_yellow_card", "opposition_second_yellow_card", "opposition_red_card", "own_goal"].includes(type);
  function availabilityCard(item: Fixture) {
    if (item.status !== "scheduled" || live.getAccountMatch(item.id)) return null;
    return <View style={{gap:8}}>{fixtures.getAccountFixturePlayers(item.id).map(entry => <View key={entry.player.membershipId} style={{gap:6}}><Text style={[text,{fontWeight:"700"}]}>{entry.player.firstName} {entry.player.lastName}</Text><Text style={text}>{entry.requiresReconfirmation ? "Please reconfirm availability" : entry.status.replace(/_/g," ")}</Text><View style={{flexDirection:"row",flexWrap:"wrap",gap:5}}>{(["available","unavailable","unsure"] as AvailabilityResponse[]).map(response => <View key={response} style={{flex:1,minWidth:90}}>{button(response.charAt(0).toUpperCase()+response.slice(1), () => {try {fixtures.submitAvailability({fixtureId:item.id,membershipId:entry.player.membershipId,response,notes:entry.response?.notes ?? "",scheduleVersion:item.scheduleVersion});setError("");} catch(e){setError(e instanceof Error ? e.message : "Unable to save availability.");}}, entry.status===response)}</View>)}</View></View>)}</View>;
  }
  return <ScrollView style={{flex:1,backgroundColor:theme.background}} contentContainerStyle={styles.content}>
    <Text style={[styles.title,text]}>{fixture ? fixture.title : "My Fixtures"}</Text>
    {button(fixture ? "Back to Fixtures" : "Return to Account", () => fixture ? setSelected("") : router.dismissTo("/player-account"))}
    {!!error && <Text style={{color:"#dc2626"}}>{error}</Text>}
    {!fixture ? <>
      {fixtures.getAvailabilityReminders().filter(r => !live.getAccountMatch(r.fixtureId)).map(r => <View key={r.fixtureId} style={panel}><Text style={[styles.heading,text]}>Availability Reminder</Text><Text style={text}>{r.title} — {r.players.join(", ")}</Text>{button("Respond to Availability", () => setSelected(r.fixtureId), true)}</View>)}
      <View style={styles.filters}>{["All","Upcoming","Live","Completed"].map(value => <View key={value} style={{flex:1,minWidth:75}}>{button(value, () => setFilter(value), filter === value)}</View>)}</View>
      {entries.filter(item => { const m = live.getAccountMatch(item.id)?.match; const playing = m?.status === "in_progress" || m?.status === "interval"; return filter === "All" || (filter === "Live" && playing) || (filter === "Completed" && (m?.status === "completed" || item.status === "completed")) || (filter === "Upcoming" && item.status === "scheduled" && !m); }).sort((a,b) => a.date.localeCompare(b.date)).map(item => {
        const v = live.getAccountMatch(item.id); const m = v ? {...v.match,votingSession:null} : null; const s = m ? getMatchScore(m) : null;
        return <View key={item.id} style={panel}><Text style={[styles.heading,text]}>{getTeamById(item.teamId)?.name ?? "Team"} vs {item.opposition}</Text><Text style={text}>{item.date} · {item.startTime}</Text><Text style={text}>{m ? m.status.replace(/_/g," ").toUpperCase() : item.status.toUpperCase()}{s ? ` · ${s.teamGoals} – ${s.oppositionGoals}` : ""}</Text>{availabilityCard(item)}{button(v?.votingStatus === "open" && !v.hasVoted ? "Voting Open — View Match" : "View Fixture", () => setSelected(item.id), true)}</View>;
      })}
      {entries.length === 0 && <Text style={text}>No fixtures for your linked players.</Text>}
    </> : <>
      <Text style={text}>{fixture.date} · {fixture.startTime} · {fixture.venue}</Text>
      {availabilityCard(fixture)}
      {match && score && view ? <>
        <View style={panel}><View style={styles.row}>
          <View style={styles.side}><Text style={[styles.heading,text]}>{match.teamName}</Text>{events.filter(e => !opposition(e.eventType) && e.eventType !== "note").map(e => <View key={e.id}><Text style={text}>{["goal","penalty_scored","opposition_own_goal"].includes(e.eventType) ? "⚽" : e.eventType.includes("second_yellow") ? "🟨🟥" : e.eventType.includes("yellow") ? "🟨" : e.eventType === "red_card" ? "🟥" : "•"} {getMatchPlayerName(match,e.playerMembershipId) || getMatchEventLabel(e.eventType)} {formatMatchEventMinute(match,e)}</Text>{e.eventType !== "goal" && <Text style={[styles.small,text]}>{getMatchEventLabel(e.eventType)}</Text>}{!!e.assistMembershipId && <Text style={[styles.small,text]}>Assist: {getMatchPlayerName(match,e.assistMembershipId)}</Text>}</View>)}</View>
          <View style={styles.centre}><Text style={[styles.score,text]}>{score.teamGoals} – {score.oppositionGoals}</Text><Text style={text}>{match.status === "completed" ? "FULL TIME" : match.status === "interval" ? "HALF TIME" : match.status === "abandoned" ? "ABANDONED" : match.status === "preparing" ? "PREPARING" : "LIVE"}</Text>{match.status !== "completed" && match.status !== "interval" && <Text style={text}>{match.clock.currentPeriod === 1 ? "First Half" : "Second Half"}</Text>}{match.status !== "completed" && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 4 }}><Text style={[styles.heading, text]}>{formatMatchClock(Math.min(getMatchElapsedSeconds(match, now), match.format.minutesPerPeriod * 60))}</Text>{getMatchElapsedSeconds(match, now) > match.format.minutesPerPeriod * 60 && <Text style={{ color: "#D97706", fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>+{formatMatchClock(getMatchElapsedSeconds(match, now) - match.format.minutesPerPeriod * 60)}</Text>}</View>}{match.status === "in_progress" && match.clock.status === "paused" && <Text style={text}>Paused</Text>}</View>
          <View style={styles.side}><Text style={[styles.heading,text,{textAlign:"right"}]}>{match.opposition}</Text>{events.filter(e => opposition(e.eventType)).map(e => <Text key={e.id} style={[text,{textAlign:"right"}]}>{e.eventType === "own_goal" ? `Own Goal (OG) — ${getMatchPlayerName(match, e.playerMembershipId)} ⚽` : e.eventType === "opposition_penalty_missed" ? "Penalty missed" : e.eventType === "opposition_penalty_scored" ? "Goal (Pen) ⚽" : e.eventType.endsWith("card") ? `${getMatchEventLabel(e.eventType).replace("Opposition ", "")} ${e.eventType.includes("second_yellow") ? "🟨🟥" : e.eventType.includes("yellow") ? "🟨" : "🟥"}` : "Goal ⚽"} {formatMatchEventMinute(match,e)}</Text>)}</View>
        </View></View>
        <View style={panel}><Text style={[styles.heading,text]}>Player of the Match</Text>{view.published && <><Text style={[styles.heading,text]}>🏆 Voted Player of the Match</Text>{view.published.results.filter(p => p.isWinner).map(p => <Text key={p.membershipId} style={text}>{p.firstName} {p.lastName}</Text>)}{!view.published.totalVotes && <Text style={text}>No votes received</Text>}<Text style={[styles.heading,text]}>🏅 Manager's Player of the Match</Text><Text style={text}>{getMatchPlayerName(match,match.managerAwardMembershipId ?? null)}</Text></>}
          {view.published ? <>{view.published.results.map(result => <Text key={result.membershipId} style={text}>{result.isWinner ? "🏆 " : ""}{result.firstName} {result.lastName} — {result.votes} votes</Text>)}</> : view.hasVoted ? <Text style={text}>Your vote has been submitted. Results will appear when published.</Text> : view.votingStatus === "open" && match.status !== "abandoned" ? <><Text style={text}>Voting is open. Select one player.</Text>{view.candidates.map(player => <View key={player.membershipId}>{button(`${choice === player.membershipId ? "✓ " : ""}${player.firstName} ${player.lastName}`, () => {setChoice(player.membershipId);setError("");}, choice === player.membershipId)}</View>)}<ActionButton label="Submit Vote" variant="primary" disabled={!choice || !view.candidates.some(p => p.membershipId === choice)} onPress={() => {try {live.castVote(match.id,choice);setChoice("");setError("");} catch(e){setError(e instanceof Error ? e.message : "Unable to vote.");}}}/></> : <Text style={text}>{view.votingStatus === "closed" ? "Voting closed. Awaiting published results." : view.votingStatus === "cancelled" ? "Voting cancelled." : "Voting is not open yet."}</Text>}
          {!!error && <Text accessibilityLiveRegion="polite" style={text}>{error}</Text>}
        </View>
        {match.status === "completed" && <><View style={panel}><Text style={[styles.heading,text]}>Match Timeline</Text>{events.map(e => <View key={e.id}><Text style={text}>{formatMatchEventMinute(match,e)} · {getMatchEventLabel(e.eventType)} · {getMatchPlayerName(match,e.playerMembershipId) || (opposition(e.eventType) ? match.opposition : match.teamName)}</Text>{e.assistMembershipId && <Text style={text}>Assist: {getMatchPlayerName(match,e.assistMembershipId)}</Text>}</View>)}</View><View style={panel}><Text style={[styles.heading,text]}>Matchday Squad</Text>{match.squad.map(p => <Text key={p.membershipId} style={text}>{p.firstName} {p.lastName}{view.published?.winnerMembershipIds.includes(p.membershipId) ? " 🏆" : ""}{view.published && match.managerAwardMembershipId === p.membershipId ? " 🏅" : ""}</Text>)}</View></>}
      </> : <Text style={text}>Live reporting has not started.</Text>}
    </>}
  </ScrollView>;
}
const styles = StyleSheet.create({content:{width:"100%",maxWidth:800,alignSelf:"center",padding:16,gap:12},title:{fontSize:24,fontWeight:"bold"},heading:{fontSize:15,fontWeight:"bold"},panel:{borderWidth:1,borderRadius:12,padding:12,gap:10},row:{flexDirection:"row",alignItems:"flex-start",gap:6},side:{flex:1,minWidth:0,gap:10},centre:{flex:1,minWidth:0,alignItems:"center",gap:5},score:{fontSize:28,fontWeight:"bold"},small:{fontSize:11},filters:{flexDirection:"row",flexWrap:"wrap",gap:5}});
