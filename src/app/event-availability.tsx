import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { useTeamEvents } from "../context/TeamEventContext";
import { useAppTheme } from "../hooks/useAppTheme";
import type { AvailabilityStatus } from "../types";

const labels: Record<AvailabilityStatus, string> = {
  available: "Available", unavailable: "Unavailable", unsure: "Unsure", awaiting_response: "Awaiting response",
};
const filters: (AvailabilityStatus | "all")[] = ["all", "available", "unavailable", "unsure", "awaiting_response"];

export default function EventAvailabilityScreen() {
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { activeTeam } = useClubs();
  const { activePlayerAccount } = usePlayerAccounts();
  const { getEventById, getEventPlayers, getEventSummary } = useTeamEvents();
  const clubId = activeTeam?.clubId ?? undefined;
  const { theme } = useAppTheme(clubId);
  const [filter, setFilter] = useState<AvailabilityStatus | "all">("all");
  const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    container: { width: "100%", maxWidth: 800, alignSelf: "center", padding: 20, gap: 12, paddingBottom: 40 },
    title: { fontSize: 28, fontWeight: "bold", color: theme.text },
    heading: { fontSize: 18, fontWeight: "600", color: theme.text },
    text: { color: theme.text, fontSize: 15 },
    detail: { color: theme.secondaryText, fontSize: 14 },
    card: { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 14, padding: 16, gap: 8 },
  });
  const event = typeof eventId === "string" ? getEventById(eventId) : null;
  const back = () => router.dismissTo("/team-calendar");
  if (!__DEV__ || activePlayerAccount || !activeTeam || activeTeam.status !== "active" || !event || event.teamId !== activeTeam.id || event.season !== activeTeam.season || !event.requiresAvailability) {
    return <ScrollView style={styles.screen} contentContainerStyle={styles.container}><Text style={styles.title}>Availability unavailable</Text><ActionButton label="Return to Calendar" variant="neutral" clubId={clubId} onPress={back} /></ScrollView>;
  }
  const summary = getEventSummary(event.id);
  const players = getEventPlayers(event.id).filter(item => filter === "all" || item.status === filter).sort((a,b) => a.player.lastName.localeCompare(b.player.lastName) || a.player.firstName.localeCompare(b.player.firstName));
  const colours = { available: theme.success, unavailable: theme.danger, unsure: theme.warning, awaiting_response: theme.secondaryText };
  const date = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", {day:"numeric",month:"long",year:"numeric"});
  return <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
    <Text style={styles.title}>Player Availability</Text>
    <View style={styles.card}>
      <Text style={styles.heading}>{event.title}</Text>
      <Text style={styles.detail}>{date(event.date)}{event.endDate !== event.date ? ` – ${date(event.endDate)}` : ""}</Text>
      <Text style={styles.detail}>{event.timeMode === "all_day" ? "All day" : event.timeMode === "to_be_confirmed" ? "Times to be confirmed" : `Start: ${event.startTime}${event.endTime ? ` · Finish: ${event.endTime}` : ""}`}</Text>
      {event.arrivalTime ? <Text style={styles.detail}>Arrival: {event.arrivalTime}</Text> : null}
      {event.venue ? <Text style={styles.detail}>{event.venue}</Text> : null}
      {event.status !== "scheduled" ? <Text style={styles.detail}>Responses closed — {event.status}</Text> : null}
      <Text style={styles.heading}>{summary.totalPlayers} Players</Text>
      <Text style={{color: theme.success}}>{summary.available} Available</Text>
      <Text style={{color: theme.danger}}>{summary.unavailable} Unavailable</Text>
      <Text style={{color: theme.warning}}>{summary.unsure} Unsure</Text>
      <Text style={styles.detail}>{summary.awaitingResponse} Awaiting response</Text>
    </View>
    <Text style={styles.heading}>Filter Players</Text>
    {filters.map(value => <ActionButton key={value} label={value === "all" ? "All Players" : labels[value]} variant={filter === value ? "primary" : "neutral"} clubId={clubId} onPress={() => setFilter(value)} />)}
    {players.length === 0 ? <Text style={styles.detail}>No players match this filter.</Text> : null}
    {players.map(item => <View key={item.player.membershipId} style={styles.card}>
      <Text style={styles.heading}>{item.player.firstName} {item.player.lastName}</Text>
      <Text style={{color: colours[item.status], fontWeight: "600"}}>{labels[item.status]}</Text>
      {item.requiresReconfirmation ? <Text style={styles.detail}>Event details changed — reconfirmation required.</Text> : null}
      {item.response?.notes ? <Text style={styles.text}>{item.requiresReconfirmation ? "Previous notes: " : "Notes: "}{item.response.notes}</Text> : null}
      {item.response ? <Text style={styles.detail}>{item.requiresReconfirmation ? "Previous response: " : "Responded: "}{new Date(item.response.respondedAt).toLocaleString("en-GB")}</Text> : null}
    </View>)}
    <ActionButton label="Return to Calendar" variant="neutral" clubId={clubId} onPress={back} />
  </ScrollView>;
}
