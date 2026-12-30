import { useCallback, useState } from "react";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import ActionButton from "../components/ActionButton";
import { getMyPbaPlayerDetails, getPlayerBirthDetails, type MyPbaPlayerDetails } from "../lib/myPbaPlayers";
import { supabase } from "../lib/supabase";

export default function MyPlayerProfileScreen() {
  const { user, isLoading, isPasswordRecovery } = useAuth();
  const { playerId } = useLocalSearchParams<{ playerId?: string }>();
  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} />;
  if (isPasswordRecovery) return <Redirect href="/reset-password" />;
  if (!user) return <Redirect href="/sign-in" />;
  const id = typeof playerId === "string" ? playerId : "";
  return <PlayerProfile key={`${user.id}:${id}`} playerId={id} />;
}

function PlayerProfile({ playerId }: { playerId: string }) {
  const router = useRouter();
  const { theme } = useAppTheme();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ player: MyPbaPlayerDetails; hasApplication: boolean; applicationError: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useFocusEffect(useCallback(() => {
    let active = true;
    void attempt;
    setLoading(true);
    setResult(null);
    setError("");
    async function load() {
      try {
        const player = playerId ? await getMyPbaPlayerDetails(playerId) : null;
        if (!active) return;
        if (!player) { setError("This player is not available to your account."); return; }
        let hasApplication = false;
        let applicationError = false;
        try {
          const { data, error: rpcError } = await supabase.rpc("get_my_pba_identity_applications");
          if (rpcError || !Array.isArray(data)) throw new Error("Application unavailable");
          hasApplication = data.some((item: { player_id: string }) => item.player_id === playerId);
        } catch { applicationError = true; }
        if (active) setResult({ player, hasApplication, applicationError });
      } catch {
        if (active) setError("Unable to load this player. Please try again.");
      } finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [playerId, attempt]));
  const player = result?.player;
  const activeAccess = player?.account_link_status === "active";
  const birth = activeAccess ? getPlayerBirthDetails(player?.date_of_birth ?? null) : null;
  const personalDetails = player ? [
    ["First name", player.first_name],
    ["Surname", player.last_name],
    ["Date of birth", activeAccess ? birth?.date ?? "Not available" : "Awaiting account approval"],
    ["Age", activeAccess ? birth ? `${birth.age} years` : "Not available" : "Awaiting account approval"],
  ] : [];
  const sections = ["My Teams", "Applications & Requests", "Team Invitations", "Fixtures & Availability", "Playing History", "Player Statistics", "Awards & Achievements"];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={styles.container}>
      <View style={styles.content}>
        <ActionButton label="Back to My Players" vectorIcon="arrow-left" onPress={() => router.dismissTo("/my-players")} variant="primary" />
        {loading ? <ActivityIndicator size="large" color={theme.primary} /> : error ? <>
          <Text accessibilityRole="alert" style={{ color: theme.danger }}>{error}</Text>
          <ActionButton label="Try Again" onPress={() => setAttempt(value => value + 1)} variant="primary" />
        </> : player && result ? <>
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.header}>
              <View style={[styles.avatar, { backgroundColor: theme.primary }]}><Text style={[styles.initials, { color: theme.onPrimary }]}>{player.first_name.charAt(0)}{player.last_name.charAt(0)}</Text></View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={[styles.title, { color: theme.text }]}>{player.first_name} {player.last_name}</Text>
                <Text style={{ color: theme.secondaryText }}>{player.relationship === "self" ? "My own player profile" : player.relationship === "parent" ? "Parent" : "Guardian"}</Text>
              </View>
            </View>
            <Text style={[styles.heading, { color: theme.text }]}>Permanent Player Registration</Text>
            <Text style={{ color: theme.text }}>PBA ID: {player.registration_number ?? "Not available"}</Text>
            <Text style={{ color: player.registration_status === "verified" ? theme.success : player.registration_status === "pending" ? theme.warning : theme.secondaryText }}>Registration: {player.registration_status === "verified" ? "Approved" : player.registration_status === "pending" ? "Pending" : player.registration_status.replace(/_/g, " ")}</Text>
            <Text style={{ color: theme.text }}>Account access: {player.account_link_status === "active" ? "Active" : "Awaiting approval"}</Text>
            {result.hasApplication && <ActionButton label="View registration application" onPress={() => router.push("/identity-verification")} variant="primary" />}
            {result.applicationError && <>
              <Text style={{ color: theme.warning }}>Registration applications could not be loaded.</Text>
              <ActionButton label="Retry applications" onPress={() => setAttempt(value => value + 1)} variant="primary" />
            </>}
          </View>
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.heading, { color: theme.text }]}>Personal Details</Text>
            {personalDetails.map(([label, value]) => (
              <View key={label} style={[styles.section, { borderTopColor: theme.border }]}>
                <Text style={{ color: theme.secondaryText }}>{label}</Text>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{value}</Text>
              </View>
            ))}
            <Text style={{ color: theme.secondaryText }}>
              {activeAccess ? "Identity details are read-only. Verified details require PBA approval before changes." : "Protected personal details are unavailable until your account link is approved."}
            </Text>
          </View>
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.heading, { color: theme.text }]}>Player dashboard</Text>
            {sections.map(section => <View key={section} style={[styles.section, { borderTopColor: theme.border }]}><Text style={[styles.sectionTitle, { color: theme.text }]}>{section}</Text><Text style={{ color: theme.secondaryText }}>Not yet available</Text></View>)}
          </View>
        </> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48 },
  content: { width: "100%", maxWidth: 850, alignSelf: "center", gap: 16 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 24, fontWeight: "800" },
  title: { fontSize: 24, fontWeight: "800" },
  heading: { fontSize: 18, fontWeight: "700" },
  section: { borderTopWidth: 1, paddingVertical: 10, gap: 4 },
  sectionTitle: { fontSize: 16, fontWeight: "600" },
});
