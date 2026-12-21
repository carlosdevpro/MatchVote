import { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View, TextInput, StyleSheet, Modal, SafeAreaView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import ActionButton from "../components/ActionButton";
import { useFixtures } from "../context/FixtureContext";
import { useClubs } from "../context/ClubContext";
import { useLiveMatches } from "../context/LiveMatchContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { getMatchScore, getMatchElapsedSeconds, formatMatchClock } from "../lib/liveMatches";
import { getMatchTimeline, getMatchEventLabel, getMatchPlayerName, formatMatchEventMinute } from "../lib/matchEvents";
import { getMatchVotingSummary } from "../lib/matchVoting";
import type { MatchEventType } from "../types";

export default function LiveMatchScreen() {
  const router = useRouter();
  const { fixtureId } = useLocalSearchParams<{ fixtureId: string }>();
  const { activeTeam } = useClubs();
  const { theme } = useAppTheme(activeTeam?.clubId ?? undefined);
  const live = useLiveMatches();
  const { getFixtureById, updateFixtureStatus } = useFixtures();
  const match = live.getMatchByFixture(typeof fixtureId === "string" ? fixtureId : "");
  const [awardOpen, setAwardOpen] = useState(false);
  const [managerChoice, setManagerChoice] = useState("");
  const [awardError, setAwardError] = useState("");
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");
  const [minutes, setMinutes] = useState<number | null>(null);
  const [eventType, setEventType] = useState<MatchEventType | null>(null);
  const [eventTime, setEventTime] = useState<{ period: number; elapsedSeconds: number } | null>(null);
  const [penaltySide, setPenaltySide] = useState<"team" | "opposition" | null>(null);
  const [cardSide, setCardSide] = useState(false);
  const [penaltyMode, setPenaltyMode] = useState(false);
  const [editAssist, setEditAssist] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editPeriod, setEditPeriod] = useState("");
  const [editSeconds, setEditSeconds] = useState("");
  const [editMinutes, setEditMinutes] = useState("");
  const [editType, setEditType] = useState<MatchEventType>("goal");
  const [confirmError, setConfirmError] = useState("");
  const [clockEdit, setClockEdit] = useState(false);
  const [clockSeconds, setClockSeconds] = useState("");
  const [player, setPlayer] = useState<string | null>(null);
  const eventLock = useRef(false);
  const [confirmation, setConfirmation] = useState<{ label: string; action: () => unknown } | null>(null);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer); }, []);
  function run(action: () => unknown) { setError(""); try { action(); setNow(Date.now()); } catch (e) { setError(e instanceof Error ? e.message : "Unable to update match."); } }
  const button = (label: string, action: () => unknown, primary = false) => <ActionButton label={label} onPress={() => run(action)} variant={primary ? "primary" : "neutral"} clubId={activeTeam?.clubId ?? undefined} />;
  const text = { color: theme.text };
  if (!match) return <View style={styles.content}><Text style={text}>Save a matchday squad before opening live reporting.</Text>{button("Go Back", () => router.back())}</View>;
  const score = getMatchScore(match);
  const timeline = getMatchTimeline(match);
  let teamGoals = 0;
  let oppositionGoals = 0;
  const feed = timeline.map(event => {
    const teamGoal = ["goal", "penalty_scored", "opposition_own_goal"].includes(event.eventType);
    const oppositionGoal = ["opposition_goal", "own_goal", "opposition_penalty_scored"].includes(event.eventType);
    if (teamGoal) teamGoals++;
    if (oppositionGoal) oppositionGoals++;
    return { event, teamGoal, oppositionGoal, score: `${teamGoals} – ${oppositionGoals}` };
  }).reverse();
  const playing = match.status === "in_progress";
  const reporting = playing || match.status === "interval";
  const voting = match.votingSession;
  const summary = getMatchVotingSummary(match);
  function choose(type: MatchEventType) {
    if (!match || eventLock.current) return;
    run(() => {
      const current = match.clock.status === "running" && playing
        ? live.pauseClock(match.id) : match;
      const time = { period: current.clock.currentPeriod, elapsedSeconds: getMatchElapsedSeconds(current) };
      if (type === "opposition_goal" || type === "opposition_own_goal") {
        live.recordEvent(match.id, { eventType: type, ...time, playerMembershipId: null, assistMembershipId: null, replacementMembershipId: null, notes: "" });
        return;
      }
      eventLock.current = true;
      setEventTime(time); setEventType(type); setPlayer(null); setCardSide(false);
    });
  }
  function cancelEvent() {
    eventLock.current = false;
    setEventType(null); setEventTime(null); setPlayer(null); setError(""); setPenaltyMode(false); setPenaltySide(null); setCardSide(false); setEditing(null);
  }
  function record(scorer: string | null, assister: string | null, override?: MatchEventType) {
    if (!match || (!eventType && !override) || !eventTime || !eventLock.current) return;
    eventLock.current = false;
    try {
      const input = { eventType: override ?? eventType!, ...eventTime, playerMembershipId: scorer, assistMembershipId: assister, replacementMembershipId: null, notes: "" };
      live.recordEvent(match.id, input);
      cancelEvent();
    } catch (e) {
      eventLock.current = true;
      setError(e instanceof Error ? e.message : "Unable to record event.");
    }
  }
  function beginPenalty() {
    if (!match || eventLock.current) return;
    run(() => {
      const current = playing && match.clock.status === "running" ? live.pauseClock(match.id) : match;
      eventLock.current = true;
      setEventTime({ period: current.clock.currentPeriod, elapsedSeconds: getMatchElapsedSeconds(current) });
      setPenaltyMode(true); setPenaltySide(null); setEventType(null); setPlayer(null);
    });
  }
  function penaltyOutcome(scored: boolean) {
    if (penaltySide === "opposition") record(null, null, scored ? "opposition_penalty_scored" : "opposition_penalty_missed");
    else setEventType(scored ? "penalty_scored" : "penalty_missed");
  }
  const isCard = eventType === "yellow_card" || eventType === "second_yellow_card" || eventType === "red_card";
  const oppositionAvailable = timeline.filter(e => e.eventType === "opposition_yellow_card").length > timeline.filter(e => e.eventType === "opposition_second_yellow_card").length;
  const editNeedsPlayer = ["goal", "own_goal", "penalty_scored", "penalty_missed", "yellow_card", "second_yellow_card", "red_card", "injury"].includes(editType);
  const editOptions: MatchEventType[] = ["goal","opposition_goal","own_goal","opposition_own_goal","penalty_scored","opposition_penalty_scored","penalty_missed","opposition_penalty_missed","yellow_card","opposition_yellow_card","red_card","opposition_red_card","opposition_second_yellow_card","injury"];
  const editedEvent = timeline.find(e => e.id === editing);
  const choosingAssist = eventType === "goal" && player !== null;
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.content}>
    <Text style={[styles.heading, text]}>Live Match Reporting</Text>
    <View style={[styles.panel, { borderColor: theme.border }]}>
      <View style={styles.scoreboardRow}>
        <View style={styles.teamColumn}>
          <Text style={[styles.teamName, text]}>{match.teamName}</Text>
          {feed.filter(({ event }) => !event.eventType.startsWith("opposition_penalty_") && !["opposition_yellow_card", "opposition_second_yellow_card", "opposition_red_card"].includes(event.eventType) && event.eventType !== "opposition_goal" && event.eventType !== "own_goal" && event.eventType !== "note").map(({ event, teamGoal }) => {
            const yellow = event.eventType.includes("yellow_card");
            const red = event.eventType.endsWith("red_card");
            const icon = teamGoal || event.eventType === "own_goal" ? "⚽" : event.eventType.includes("second_yellow") ? "🟨🟥" : yellow ? "🟨" : red ? "🟥" : "•";
            return <View key={event.id} style={styles.sideEvent}>
              <Text style={styles.sideIcon}>{icon}</Text>
              <View style={styles.sideDetails}>
                <Text style={[styles.sideName, text]}>{event.playerMembershipId ? getMatchPlayerName(match, event.playerMembershipId) : getMatchEventLabel(event.eventType)} {formatMatchEventMinute(match, event)}</Text>
                {event.eventType !== "goal" && event.eventType !== "opposition_own_goal" && <Text style={[styles.sideCaption, text]}>{getMatchEventLabel(event.eventType)}</Text>}
                {event.assistMembershipId && <Text style={[styles.sideCaption, text]}>Assist: {getMatchPlayerName(match, event.assistMembershipId)}</Text>}
              </View>
            </View>;
          })}
        </View>
        <View style={styles.scoreColumn}>
          <Text style={[styles.compactScore, text]}>{score.teamGoals} – {score.oppositionGoals}</Text>
          <Text style={[styles.scoreStatus, text]}>{match.status === "completed" ? "FULL TIME" : match.status === "interval" ? "HALF TIME" : match.status.replace(/_/g, " ").toUpperCase()}</Text>
          {match.status !== "interval" && match.status !== "completed" && <Text style={[styles.scoreStatus, text]}>{match.clock.currentPeriod === 1 ? "First Half" : "Second Half"}</Text>}
          {match.status !== "completed" && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 4 }}><Text style={[styles.compactClock, text]}>{formatMatchClock(Math.min(getMatchElapsedSeconds(match, now), match.format.minutesPerPeriod * 60))}</Text>{getMatchElapsedSeconds(match, now) > match.format.minutesPerPeriod * 60 && <Text style={{ color: "#D97706", fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>+{formatMatchClock(getMatchElapsedSeconds(match, now) - match.format.minutesPerPeriod * 60)}</Text>}</View>}
          {playing && match.clock.status === "paused" && <Text style={[styles.scoreStatus, { color: "#D97706", fontWeight: "700" }]}>Match paused</Text>}
        </View>
        <View style={styles.teamColumn}>
          <Text style={[styles.teamName, styles.rightText, text]}>{match.opposition}</Text>
          {feed.filter(({ oppositionGoal, event }) => oppositionGoal || event.eventType === "opposition_penalty_missed" || ["opposition_yellow_card", "opposition_second_yellow_card", "opposition_red_card"].includes(event.eventType)).map(({ event }) => <View key={event.id} style={styles.oppositionEvent}>
            <Text style={[styles.sideName, text]}>{event.eventType === "own_goal" ? `Own Goal (OG) — ${getMatchPlayerName(match, event.playerMembershipId)}` : event.eventType === "opposition_penalty_scored" ? "Goal (Pen)" : event.eventType === "opposition_penalty_missed" ? "Penalty missed" : event.eventType.endsWith("card") ? getMatchEventLabel(event.eventType).replace("Opposition ", "") : "Goal"} {formatMatchEventMinute(match, event)}</Text>
            <Text style={styles.sideIcon}>{event.eventType === "opposition_penalty_missed" ? "×" : event.eventType.includes("second_yellow") ? "🟨🟥" : event.eventType.includes("yellow_card") ? "🟨" : event.eventType.endsWith("red_card") ? "🟥" : "⚽"}</Text>
          </View>)}
        </View>
      </View>
    </View>
    {voting?.publishedAt && <View style={{padding:16,gap:8,alignItems:"center"}}><Text style={[styles.heading,text]}>🏆 Voted Player of the Match</Text>{summary.results.filter(p => p.isWinner).map(p => <Text key={p.membershipId} style={text}>{p.firstName} {p.lastName} — {p.votes} votes</Text>)}{!summary.totalVotes && <Text style={text}>No votes received</Text>}<Text style={[styles.heading,text]}>🏅 Manager's Player of the Match</Text><Text style={text}>{getMatchPlayerName(match,match.managerAwardMembershipId ?? null)}</Text></View>}
    {!eventType && error !== "" && <Text style={{ color: "#dc2626" }}>{error}</Text>}
    <Modal visible={!!confirmation} transparent animationType="fade" onRequestClose={() => {setConfirmation(null);setConfirmError("");}}><View style={styles.modalBackdrop}><SafeAreaView style={[styles.modalSheet,{backgroundColor:theme.background}]}>
      <Text style={[styles.heading,text]}>{confirmation?.label === "open voting before full time" ? "Voting Not Opened" : `Confirm ${confirmation?.label}?`}</Text>
      {!!confirmError && <Text style={{color:"#dc2626"}}>{confirmError}</Text>}
      {confirmation?.label === "open voting before full time" && <Text style={text}>You must open Player of the Match voting before ending the match.</Text>}
      {button(confirmation?.label === "open voting before full time" ? "Open Voting" : "Confirm", () => {try {confirmation?.action();setConfirmation(null);setConfirmError("");} catch(e) {setConfirmError(e instanceof Error ? e.message : "Unable to update match.");}}, true)}
      {button("Cancel", () => {setConfirmation(null);setConfirmError("");})}
    </SafeAreaView></View></Modal>
    {match.status === "preparing" && <>
      <Text style={[styles.heading, text]}>Match duration</Text>
      {minutes === null ? <>
        <Text style={text}>Select minutes per half</Text>
        {[ [20, 25, 30], [35, 40, 45] ].map((row, index) => <View key={index} style={{ flexDirection: "row", gap: 8 }}>{row.map(duration => <View key={duration} style={{ flex: 1 }}>{button(`${duration} mins`, () => setMinutes(duration))}</View>)}</View>)}
        <Text style={text}>Choose a duration before starting the match.</Text>
      </> : <>
        <Text style={text}>2 × {minutes} minute halves · {minutes * 2} minutes total</Text>
        {button("Change Duration", () => setMinutes(null))}
        {button("Start Match", () => { live.saveMatchFormat(match.id, { numberOfPeriods: 2, minutesPerPeriod: minutes, rollingSubstitutions: true }); live.startMatch(match.id); }, true)}
      </>}
    </>}
    {(match.status === "preparing" || reporting) && button(`Matchday Squad (${match.squad.length})`, () => router.push({ pathname: "/matchday-squad", params: { fixtureId: match.fixtureId } }))}
    {playing && <>
      {match.clock.status === "running" ? button("Pause Clock", () => live.pauseClock(match.id)) : button("Resume Match", () => live.resumeClock(match.id), true)}
      {button("Adjust Match Clock", () => { const current = match.clock.status === "running" ? live.pauseClock(match.id) : match; setClockSeconds(String(getMatchElapsedSeconds(current))); setClockEdit(true); })}
      {match.clock.currentPeriod < match.format.numberOfPeriods ? button("End First Half", () => setConfirmation({ label: "end first half", action: () => live.endPeriod(match.id) })) : button("End Match", () => setConfirmation({ label: "full time", action: () => { if (voting?.status !== "open") live.openVoting(match.id); live.finishMatch(match.id); updateFixtureStatus(match.fixtureId, "completed"); } }))}
    </>}
    {match.status === "completed" && getFixtureById(match.fixtureId)?.status === "scheduled" && button("Synchronise Fixture Completion", () => updateFixtureStatus(match.fixtureId, "completed"), true)}
    {match.status === "interval" && button("Start Second Half", () => live.startNextPeriod(match.id), true)}
    {reporting && <>
      <Text style={[styles.heading, text]}>Record Match Event</Text>
      {(["goal", "opposition_goal", "yellow_card", "red_card", "own_goal", "opposition_own_goal", "injury"] as MatchEventType[]).map(type => <View key={type}>{button(getMatchEventLabel(type), () => choose(type))}</View>)}
      {button("Penalty Awarded", beginPenalty)}
      <Modal visible={eventType !== null || penaltyMode} animationType="slide" transparent onRequestClose={cancelEvent}>
        <View style={styles.modalBackdrop}>
          <SafeAreaView style={[styles.modalSheet, { backgroundColor: theme.background }]}>
            {penaltyMode && !eventType && <>
              <Text style={[styles.heading, text]}>{penaltySide ? "Penalty outcome" : "Penalty awarded to which team?"}</Text>
              {!penaltySide ? <>{button(match.teamName, () => setPenaltySide("team"))}{button(match.opposition, () => setPenaltySide("opposition"))}</> : <>{button("Penalty Scored", () => penaltyOutcome(true), true)}{button("Penalty Missed", () => penaltyOutcome(false))}{button("Back", () => setPenaltySide(null))}</>}
              {error !== "" && <Text style={{ color: "#dc2626" }}>{error}</Text>}
              {button("Cancel Event", cancelEvent)}
            </>}
            {isCard && !cardSide && <>
              <Text style={[styles.heading, text]}>{getMatchEventLabel(eventType!)} — Which team?</Text>
              {button(match.teamName, () => setCardSide(true))}
              {button(match.opposition, () => record(null, null, (`opposition_${eventType}` as MatchEventType)))}
              {eventType === "yellow_card" && oppositionAvailable && button(`${match.opposition} — Second Yellow (Red)`, () => record(null, null, "opposition_second_yellow_card"))}
              {error !== "" && <Text style={{color:"#dc2626"}}>{error}</Text>}
              {button("Cancel Event", cancelEvent)}
            </>}
            {eventType && (!isCard || cardSide) && <>
            <Text style={[styles.heading, text]}>{eventType === "goal" ? (choosingAssist ? "Who assisted?" : "Who scored?") : eventType === "penalty_scored" ? "Who scored the penalty?" : eventType === "penalty_missed" ? "Who took the penalty?" : getMatchEventLabel(eventType)}</Text>
            {eventType === "goal" && <Text style={text}>Step {choosingAssist ? 2 : 1} of 2</Text>}
            {eventTime && <Text style={text}>{eventTime.period === 1 ? "First Half" : "Second Half"} · {formatMatchClock(eventTime.elapsedSeconds)}</Text>}
            {choosingAssist && <Text style={text}>Scorer: {getMatchPlayerName(match, player)}</Text>}
            {choosingAssist && button("No Assist", () => record(player!, null), true)}
            <ScrollView key={choosingAssist ? "assist" : "player"} style={styles.modalList} contentContainerStyle={{ gap: 10, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
              {match.squad.filter(p => (!choosingAssist || p.membershipId !== player) && (!isCard || !timeline.some(e => e.playerMembershipId === p.membershipId && (e.eventType === "red_card" || e.eventType === "second_yellow_card")))).map(p => <View key={p.membershipId}>{button(`${p.firstName} ${p.lastName}`, () => {
                if (choosingAssist) record(player!, p.membershipId);
                else if (eventType === "goal") setPlayer(p.membershipId);
                else record(p.membershipId, null);
              })}</View>)}
            </ScrollView>
            {error !== "" && <Text style={{ color: "#dc2626" }}>{error}</Text>}
            {choosingAssist && button("Back to Goal Scorer", () => setPlayer(null))}
            {isCard && button("Back to Team", () => setCardSide(false))}
            {penaltyMode && button("Back to Outcome", () => setEventType(null))}
            {button("Cancel Event", cancelEvent)}
            </>}
          </SafeAreaView>
        </View>
      </Modal>
    </>}
    {match.status !== "preparing" && <View style={[styles.panel, { borderColor: theme.border }]}>
      <View style={styles.feedHeader}>
        <Text style={[styles.heading, text]}>Match Timeline</Text>
        <Text style={{ color: reporting ? "#DC2626" : theme.text, fontWeight: "700" }}>{reporting ? "● LIVE" : match.status === "completed" ? "FULL TIME" : "ABANDONED"}</Text>
      </View>
      {feed.map(({ event, teamGoal, oppositionGoal, score: eventScore }) => {
        const goal = teamGoal || oppositionGoal;
        const yellow = event.eventType.includes("yellow_card");
        const red = event.eventType.endsWith("red_card");
        const colour = goal ? "#15803D" : yellow ? "#B45309" : red ? "#DC2626" : theme.text;
        return <View key={event.id} style={[styles.feedRow, { borderColor: theme.border }]}>
          <Text style={[styles.feedMinute, text]}>{formatMatchEventMinute(match, event)}</Text>
          <Text style={styles.feedIcon}>{goal ? "⚽" : event.eventType.includes("second_yellow") ? "🟨🟥" : yellow ? "🟨" : red ? "🟥" : "•"}</Text>
          <View style={styles.feedDetails}>
            <Text style={{ color: colour, fontWeight: "800" }}>{goal ? `GOAL! ${teamGoal ? match.teamName : match.opposition}` : getMatchEventLabel(event.eventType).toUpperCase()}</Text>
            {event.eventType.startsWith("opposition_") && event.eventType.endsWith("card") && <Text style={text}>{match.opposition}</Text>}
            {event.playerMembershipId && <Text style={[text, { fontWeight: "700" }]}>{getMatchPlayerName(match, event.playerMembershipId)}</Text>}
            {event.assistMembershipId && <Text style={text}>Assist: {getMatchPlayerName(match, event.assistMembershipId)}</Text>}
            {(event.eventType === "own_goal" || event.eventType === "opposition_own_goal" || event.eventType === "penalty_scored" || event.eventType === "opposition_penalty_scored") && <Text style={text}>{getMatchEventLabel(event.eventType)}</Text>}
            {goal && <Text style={text}>{match.teamName} {eventScore} {match.opposition}</Text>}
            {event.notes !== "" && <Text style={text}>{event.notes}</Text>}
            {(reporting || match.status === "completed") && button("Edit Event", () => { if (playing && match.clock.status === "running") live.pauseClock(match.id); setEditing(event.id); setPlayer(event.playerMembershipId); setEditPeriod(String(event.period)); setEditMinutes(String(Math.floor(event.elapsedSeconds/60))); setEditSeconds(String(event.elapsedSeconds%60)); setEditType(event.eventType === "second_yellow_card" ? "yellow_card" : event.eventType); setEditAssist(event.assistMembershipId); })}
            {(reporting || match.status === "completed") && button("Remove Event", () => {if (playing && match.clock.status === "running") live.pauseClock(match.id); setConfirmError(""); setConfirmation({ label: `remove ${getMatchEventLabel(event.eventType)}`, action: () => live.removeEvent(match.id, event.id) });})}
          </View>
        </View>;
      })}
      <View style={[styles.feedRow, { borderColor: theme.border }]}>
        <Text style={[styles.feedMinute, text]}>{match.startedAt ? new Date(match.startedAt).toLocaleTimeString("en-GB", {hour:"2-digit", minute:"2-digit"}) : ""}</Text><Text style={styles.feedIcon}>◷</Text><View style={styles.feedDetails}><Text style={[text, { fontWeight: "800" }]}>KICK-OFF</Text><Text style={text}>The match is underway.</Text></View>
      </View>
    </View>}
    <Modal visible={clockEdit} transparent animationType="slide" onRequestClose={() => setClockEdit(false)}><View style={styles.modalBackdrop}><SafeAreaView style={[styles.modalSheet, { backgroundColor: theme.background }]}>
      <Text style={[styles.heading, text]}>Adjust Match Clock</Text>
      <Text style={text}>Time in current half</Text>
      <Text style={[styles.heading, text, {textAlign: "center"}]}>{formatMatchClock(Math.max(0, Number(clockSeconds) || 0))}</Text>
      <View style={{flexDirection: "row", gap: 12}}>
        <View style={{flex: 1}}><Text style={text}>Minutes</Text><TextInput style={[styles.input, text]} keyboardType="number-pad" value={String(Math.floor((Number(clockSeconds)||0)/60))} onChangeText={v => {if (/^\d{0,4}$/.test(v)) setClockSeconds(String(Number(v)*60+(Number(clockSeconds)||0)%60));}}/></View>
        <View style={{flex: 1}}><Text style={text}>Seconds</Text><TextInput style={[styles.input, text]} keyboardType="number-pad" value={String((Number(clockSeconds)||0)%60)} onChangeText={v => {if (/^\d{0,2}$/.test(v) && Number(v)<=59) setClockSeconds(String(Math.floor((Number(clockSeconds)||0)/60)*60+Number(v)));}}/></View>
      </View>
      {[-1,1].map(sign => <View key={sign} style={{flexDirection: "row", gap: 6}}>{[1,5,10].map(minutes => <View key={minutes} style={{flex: 1}}>{button(`${sign>0?"+":"-"}${minutes} min`, () => setClockSeconds(previous => String(Math.max(0, (Number(previous)||0)+sign*minutes*60))))}</View>)}</View>)}
      {error !== "" && <Text style={{color:"#dc2626"}}>{error}</Text>}
      {button("Save Clock Adjustment", () => { if (!/^\d+$/.test(clockSeconds)) throw new Error("Enter a valid match time."); live.adjustClock(match.id, Number(clockSeconds)); setClockEdit(false); }, true)}{button("Cancel", () => setClockEdit(false))}
    </SafeAreaView></View></Modal>
    <Modal visible={!!editedEvent} transparent animationType="slide" onRequestClose={cancelEvent}><View style={styles.modalBackdrop}><SafeAreaView style={[styles.modalSheet, {backgroundColor:theme.background}]}>{editedEvent && <>
      <Text style={[styles.heading,text]}>Edit Match Event</Text>
      <ScrollView style={styles.modalList} contentContainerStyle={{gap:8}}>
      <Text style={text}>Event type and team</Text>{editOptions.map(type => <View key={type}>{button(`${type.startsWith("opposition_") ? match.opposition : match.teamName} — ${getMatchEventLabel(type)}`, () => {setEditType(type);setEditAssist(null);}, editType === type)}</View>)}
      <Text style={text}>Match half</Text><View style={{flexDirection:"row",gap:8}}>{[1,2].filter(half => half <= match.clock.currentPeriod).map(half => <View key={half} style={{flex:1}}>{button(half === 1 ? "First Half" : "Second Half", () => setEditPeriod(String(half)), editPeriod === String(half))}</View>)}</View>
      <View style={{flexDirection:"row",gap:12}}><View style={{flex:1}}><Text style={text}>Minutes in half</Text><TextInput style={[styles.input,text]} keyboardType="number-pad" value={editMinutes} onChangeText={setEditMinutes}/></View><View style={{flex:1}}><Text style={text}>Seconds</Text><TextInput style={[styles.input,text]} keyboardType="number-pad" value={editSeconds} onChangeText={setEditSeconds}/></View></View>
      {editNeedsPlayer && <><Text style={text}>Player</Text>{match.squad.map(p => <View key={p.membershipId}>{button(`${player===p.membershipId?"✓ ":""}${p.firstName} ${p.lastName}`, () => {setPlayer(p.membershipId); if(editAssist===p.membershipId)setEditAssist(null);})}</View>)}</>}
      {editType === "goal" && <><Text style={text}>Assist</Text>{button(editAssist===null?"✓ No Assist":"No Assist",()=>setEditAssist(null))}{match.squad.filter(p=>p.membershipId!==player).map(p=><View key={p.membershipId}>{button(`${editAssist===p.membershipId?"✓ ":""}${p.firstName} ${p.lastName}`,()=>setEditAssist(p.membershipId))}</View>)}</>}
      </ScrollView>{error!=="" && <Text style={{color:"#dc2626"}}>{error}</Text>}
      {button("Save Changes",()=>{if(!/^\d+$/.test(editPeriod)||!/^\d+$/.test(editMinutes)||!/^\d+$/.test(editSeconds)||Number(editSeconds)>59)throw new Error("Enter a valid half and elapsed seconds."); live.editEvent(match.id,editedEvent.id,{eventType:editType,period:Number(editPeriod),elapsedSeconds:Number(editMinutes)*60+Number(editSeconds),playerMembershipId:editNeedsPlayer?player:null,assistMembershipId:editType==="goal"?editAssist:null,replacementMembershipId:editType==="substitution"?editedEvent.replacementMembershipId:null,notes:editedEvent.notes});cancelEvent();},true)}{button("Cancel",cancelEvent)}
    </>}</SafeAreaView></View></Modal>
    {match.status === "completed" && <View style={{gap:8,padding:12}}><Text style={[styles.heading,text]}>Matchday Squad</Text>{match.squad.map(p => <Text key={p.membershipId} style={text}>{p.firstName} {p.lastName}{voting?.publishedAt && summary.winnerMembershipIds.includes(p.membershipId) ? " 🏆" : ""}{voting?.publishedAt && match.managerAwardMembershipId === p.membershipId ? " 🏅" : ""}</Text>)}</View>}
    <Text style={[styles.heading, text]}>Match Voting</Text>
    <Text style={text}>{voting?.publishedAt ? "Awards published" : voting?.status ?? "Waiting"}</Text>
    {(!voting || voting.status === "waiting") && (match.status === "completed" || (playing && match.clock.currentPeriod === 2)) && button("Open Voting", () => live.openVoting(match.id), true)}
    {match.status === "completed" && !voting?.publishedAt && (voting?.status === "open" || voting?.status === "closed") && button("Close Voting & Publish Awards", () => {setManagerChoice("");setAwardError("");setAwardOpen(true);}, true)}
    <Modal visible={awardOpen} transparent animationType="slide" onRequestClose={() => setAwardOpen(false)}><View style={styles.modalBackdrop}><SafeAreaView style={[styles.modalSheet,{backgroundColor:theme.background}]}><ScrollView>
      <Text style={[styles.heading,text]}>Manager's Player of the Match</Text>
      {match.squad.map(p => <View key={p.membershipId}>{button(`${managerChoice === p.membershipId ? "✓ " : ""}${p.firstName} ${p.lastName}`, () => setManagerChoice(p.membershipId), managerChoice === p.membershipId)}</View>)}
      {!!awardError && <Text style={{color:"#dc2626"}}>{awardError}</Text>}
      {button("Publish Both Awards", () => {try {if (!managerChoice) throw new Error("Select a player first.");live.finalizeAwards(match.id,managerChoice);setAwardOpen(false);} catch(e){setAwardError(e instanceof Error ? e.message : "Unable to publish awards.");}},true)}
      {button("Cancel", () => setAwardOpen(false))}
    </ScrollView></SafeAreaView></View></Modal>
    {reporting && button("Abandon Match", () => setConfirmation({ label: "abandon match", action: () => live.abandonMatch(match.id) }))}
    {button("Back to Fixtures", () => router.back())}
  </ScrollView>;
}
const styles = StyleSheet.create({
  scoreboardRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  teamColumn: { flex: 1, minWidth: 0, gap: 10 },
  teamName: { fontSize: 15, fontWeight: "800", marginBottom: 6 },
  rightText: { textAlign: "right" },
  scoreColumn: { flex: 1, minWidth: 0, alignItems: "center", gap: 5 },
  compactScore: { fontSize: 32, fontWeight: "800", textAlign: "center", fontVariant: ["tabular-nums"] },
  compactClock: { fontSize: 24, fontWeight: "800", textAlign: "center", fontVariant: ["tabular-nums"] },
  scoreStatus: { fontSize: 11, textAlign: "center" },
  sideEvent: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  sideIcon: { fontSize: 14 },
  sideDetails: { flex: 1, minWidth: 0, gap: 2 },
  sideName: { fontSize: 12, fontWeight: "700", flexShrink: 1 },
  sideCaption: { fontSize: 11 },
  oppositionEvent: { flexDirection: "row", justifyContent: "flex-end", alignItems: "flex-start", gap: 4 },
 feedHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }, feedRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderTopWidth: 1, paddingVertical: 12 }, feedMinute: { width: 48, fontWeight: "800", fontSize: 15 }, feedIcon: { width: 30, fontSize: 22, textAlign: "center" }, feedDetails: { flex: 1, gap: 5 }, modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 16 }, modalSheet: { width: "100%", maxWidth: 600, maxHeight: "90%", borderRadius: 18, padding: 18, gap: 12 }, modalList: { flexGrow: 0, flexShrink: 1 }, content: { padding: 20, gap: 12, paddingBottom: 48, width: "100%", maxWidth: 800, alignSelf: "center" }, heading: { fontSize: 22, fontWeight: "700" }, panel: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 10 }, center: { textAlign: "center", fontSize: 16 }, score: { fontSize: 42, fontWeight: "800", textAlign: "center", fontVariant: ["tabular-nums"] }, input: { borderWidth: 1, borderRadius: 8, padding: 12 } });
