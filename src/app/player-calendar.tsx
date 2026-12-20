import { useState } from "react";
import { useRouter } from "expo-router";
import { ScrollView, View, Text, TextInput, StyleSheet } from "react-native";
import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { useFixtures } from "../context/FixtureContext";
import { useTeamEvents } from "../context/TeamEventContext";
import { useAppTheme } from "../hooks/useAppTheme";
import type { AvailabilityResponse, AvailabilityStatus, TeamCalendarEntry } from "../types";

const labels: Record<AvailabilityStatus, string> = {
  available: "Available", unavailable: "Unavailable", unsure: "Unsure",
  awaiting_response: "Awaiting response",
};
const options: AvailabilityResponse[] = ["available", "unavailable", "unsure"];
function formatDate(date: string) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function ResponseCard({ name, status, notes, reconfirm, open, save }: {
  name: string; status: AvailabilityStatus; notes: string; reconfirm: boolean;
  open: boolean; save: (response: AvailabilityResponse, notes: string) => void;
}) {
  const { theme } = useAppTheme();
  const [choice, setChoice] = useState<AvailabilityResponse | null>(status === "awaiting_response" ? null : status);
  const [draft, setDraft] = useState(notes);
  const [message, setMessage] = useState("");
  return <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.surface }]}>
    <Text style={[styles.heading, { color: theme.text }]}>{name}</Text>
    <Text style={{ color: theme.text }}>Current response: {labels[status]}</Text>
    {reconfirm && <Text style={{ color: theme.text }}>Event details changed. Please reconfirm your availability.</Text>}
    {open ? <>
      {options.map(option => <ActionButton key={option} label={(choice === option ? "✓ " : "") + labels[option]}
        variant={choice === option ? "primary" : "neutral"} onPress={() => { setChoice(option); setMessage(""); }} />)}
      <Text style={{ color: theme.text }}>Notes (optional)</Text>
      <TextInput value={draft} onChangeText={value => { setDraft(value); setMessage(""); }} maxLength={500} multiline
        placeholder="Additional information for the manager" placeholderTextColor={theme.secondaryText}
        style={[styles.input, { color: theme.text, borderColor: theme.border }]} />
      <ActionButton label="Save Availability" variant="primary" disabled={!choice} onPress={() => {
        if (!choice) return;
        try { save(choice, draft); setMessage("Availability saved."); }
        catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save availability."); }
      }} />
    </> : <Text style={{ color: theme.secondaryText }}>Responses are closed.{notes ? ` Notes: ${notes}` : ""}</Text>}
    {message !== "" && <Text accessibilityLiveRegion="polite" style={{ color: theme.text }}>{message}</Text>}
  </View>;
}

export default function PlayerCalendarScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { activePlayerAccount } = usePlayerAccounts();
  const { getTeamById } = useClubs();
  const fixtures = useFixtures();
  const events = useTeamEvents();
  const [filter, setFilter] = useState<"all" | "fixture" | "event">("all");
  const [selected, setSelected] = useState<string | null>(null);
  const back = () => router.dismissTo("/player-account");
  if (!__DEV__ || !activePlayerAccount) return <View style={styles.container}>
    <Text style={{ color: theme.text }}>Select an authorised player account.</Text>
    <ActionButton label="Return to Account" variant="neutral" onPress={back} />
  </View>;
  const entries: TeamCalendarEntry[] = [...fixtures.getAccountFixtures(), ...events.getAccountEvents()];
  const visible = entries.filter(entry => filter === "all" || (filter === "fixture" ? entry.eventType === "fixture" : entry.eventType !== "fixture"))
    .sort((a,b) => `${a.date}T${a.startTime ?? "00:00"}`.localeCompare(`${b.date}T${b.startTime ?? "00:00"}`));
  return <ScrollView style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={styles.container}>
    <Text style={[styles.title, { color: theme.text }]}>My Calendar & Availability</Text>
    <Text style={{ color: theme.secondaryText }}>{activePlayerAccount.firstName} {activePlayerAccount.lastName}</Text>
    <ActionButton label="Return to Account" variant="neutral" onPress={back} />
    {(["all", "fixture", "event"] as const).map(value => <ActionButton key={value} label={value === "all" ? "All Calendar Entries" : value === "fixture" ? "Matches" : "Other Events"} variant={filter === value ? "primary" : "neutral"} onPress={() => { setFilter(value); setSelected(null); }} />)}
    {visible.length === 0 && <Text style={{ color: theme.text }}>No calendar entries for your linked players.</Text>}
    {visible.map(entry => {
      const isFixture = entry.eventType === "fixture";
      const required = isFixture || entry.requiresAvailability;
      const rows = isFixture ? fixtures.getAccountFixturePlayers(entry.id) : events.getAccountEventPlayers(entry.id);
      const open = required && entry.status === "scheduled";
      const key = `${entry.eventType}-${entry.id}`;
      return <View key={key} style={[styles.card, { borderColor: theme.border, backgroundColor: theme.surface }]}>
        <Text style={[styles.heading, { color: theme.text }]}>{getTeamById(entry.teamId)?.name ?? "Team"} · {entry.season}</Text>
        <Text style={[styles.heading, { color: theme.text }]}>{entry.title}</Text>
        <Text style={{ color: theme.text }}>{formatDate(entry.date)}{!isFixture && entry.endDate !== entry.date ? ` – ${formatDate(entry.endDate)}` : ""}</Text>
        <Text style={{ color: theme.text }}>{isFixture ? `Kick-off: ${entry.startTime}` : entry.timeMode === "all_day" ? "All day" : entry.timeMode === "to_be_confirmed" ? "Time to be confirmed" : `Start: ${entry.startTime}`}</Text>
        {!!entry.arrivalTime && <Text style={{ color: theme.text }}>Meet: {entry.arrivalTime}</Text>}
        {!!entry.endTime && <Text style={{ color: theme.text }}>Finish: {entry.endTime}</Text>}
        <Text style={{ color: theme.text }}>Status: {entry.status}</Text>
        {!!entry.venue && <Text style={{ color: theme.text }}>{entry.venue}</Text>}
        {!!entry.address && <Text style={{ color: theme.text }}>{entry.address} {entry.postcode}</Text>}
        {!!entry.pitchInformation && <Text style={{ color: theme.text }}>{entry.pitchInformation}</Text>}
        {!isFixture && !!entry.accessInstructions && <Text style={{ color: theme.text }}>{entry.accessInstructions}</Text>}
        {!!entry.kitRequirements && <Text style={{ color: theme.text }}>Kit: {entry.kitRequirements}</Text>}
        {!!entry.notes && <Text style={{ color: theme.text }}>{entry.notes}</Text>}
        {!required ? <Text style={{ color: theme.secondaryText }}>Availability not required</Text> : <>
          {rows.map(row => <Text key={row.player.membershipId} style={{ color: theme.text }}>{row.player.firstName} {row.player.lastName}: {labels[row.status]}</Text>)}
          <ActionButton label={selected === key ? "Hide Availability" : "View / Update Availability"} variant="primary" onPress={() => setSelected(selected === key ? null : key)} />
          {selected === key && rows.map(row => <ResponseCard key={`${activePlayerAccount.id}-${key}-${row.player.membershipId}-${entry.scheduleVersion}`} name={`${row.player.firstName} ${row.player.lastName}`} status={row.status} notes={row.response?.notes ?? ""} reconfirm={row.requiresReconfirmation} open={open} save={(response, notes) => {
            const input = { membershipId: row.player.membershipId, response, notes, scheduleVersion: entry.scheduleVersion };
            if (isFixture) fixtures.submitAvailability({ ...input, fixtureId: entry.id });
            else events.submitEventAvailability({ ...input, eventId: entry.id });
          }} />)}
        </>}
      </View>;
    })}
  </ScrollView>;
}
const styles = StyleSheet.create({
  container: { width: "100%", maxWidth: 700, alignSelf: "center", padding: 20, gap: 12 },
  title: { fontSize: 24, fontWeight: "bold", textAlign: "center" },
  heading: { fontSize: 18, fontWeight: "bold" },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 10 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, minHeight: 80, textAlignVertical: "top" },
});
