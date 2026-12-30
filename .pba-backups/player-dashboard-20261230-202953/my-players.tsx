import { useCallback, useState } from "react";
import {
  Redirect,
  useFocusEffect,
  useRouter,
} from "expo-router";

import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { useAppTheme } from "../hooks/useAppTheme";
import ActionButton from "../components/ActionButton";

type Player = {
  player_id: string;
  first_name: string;
  last_name: string;
  registration_number: string | null;
  registration_status: string;
  relationship: string;
  account_link_status: string;
};

type Application = {
  player_id: string;
  review_id: string;
};

export default function MyPlayersScreen() {
  const { user, isLoading, isPasswordRecovery } = useAuth();

  if (isLoading) {
    return <ActivityIndicator style={{ flex: 1 }} />;
  }

  if (isPasswordRecovery) {
    return <Redirect href="/reset-password" />;
  }

  if (!user) {
    return <Redirect href="/sign-in" />;
  }

  return <PlayerList key={user.id} userId={user.id} />;
}

function PlayerList({ userId }: { userId: string }) {
  const router = useRouter();
  const { theme } = useAppTheme();

  const [players, setPlayers] = useState<Player[]>([]);
  const [applications, setApplications] =
    useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setLoading(true);
      setError("");
      setPlayers([]);
      setApplications([]);

      async function load() {
        try {
          const [playerResult, applicationResult] =
            await Promise.all([
              supabase.rpc("get_my_pba_players"),
              supabase.rpc("get_my_pba_identity_applications"),
            ]);

          if (playerResult.error) throw playerResult.error;
          if (applicationResult.error) throw applicationResult.error;

          if (!active) return;

          setPlayers(
            Array.isArray(playerResult.data)
              ? playerResult.data
              : []
          );

          setApplications(
            Array.isArray(applicationResult.data)
              ? applicationResult.data
              : []
          );

        } catch {
          if (active) {
            setError(
              "Unable to load your players. Please try again."
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      void load();

      return () => {
        active = false;
      };
    }, [userId, attempt])
  );

  const query = search.trim().toLowerCase();

  const filtered = players
    .filter((player) =>
      (
        player.first_name + " " +
        player.last_name + " " +
        (player.registration_number ?? "")
      ).toLowerCase().includes(query)
    )
    .sort((a, b) =>
      a.last_name.localeCompare(b.last_name) ||
      a.first_name.localeCompare(b.first_name)
    );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.text }]}>
          My Players
        </Text>

        <Text style={[styles.body, { color: theme.text }]}>
          Manage your linked players and permanent registrations.
        </Text>

        <ActionButton
          label="Back to My Account"
          vectorIcon="arrow-left"
          onPress={() => router.replace("/my-account")}
          variant="primary"
        />

        {loading ? (
          <ActivityIndicator size="large" />
        ) : error ? (
          <>
            <Text style={styles.error}>{error}</Text>

            <ActionButton
              label="Try Again"
              onPress={() => setAttempt((value) => value + 1)}
              variant="primary"
            />
          </>
        ) : (
          <>
            <Text style={[styles.heading, { color: theme.text }]}>
              Linked players ({players.length})
            </Text>

            {players.length > 0 && (
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search name or PBA ID..."
                placeholderTextColor="#94a3b8"
                autoCorrect={false}
                style={styles.search}
              />
            )}

            {players.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.name}>
                  No linked players yet
                </Text>
                <Text style={styles.description}>
                  Players linked to your account will appear here,
                  including those awaiting permanent registration.
                </Text>
              </View>
            ) : filtered.length === 0 ? (
              <Text style={[styles.body, { color: theme.text }]}>
                No matching players.
              </Text>
            ) : (
              <ScrollView horizontal keyboardShouldPersistTaps="handled">
                <View style={[styles.table, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <View style={[styles.row, { borderBottomColor: theme.border, backgroundColor: theme.background }]}>
                    <Text style={[styles.nameColumn, styles.columnHeading, { color: theme.text }]}>Player name</Text>
                    <Text style={[styles.idColumn, styles.columnHeading, { color: theme.text }]}>PBA ID</Text>
                    <Text style={[styles.statusColumn, styles.columnHeading, { color: theme.text }]}>Registration</Text>
                    <View style={styles.arrowColumn} />
                  </View>
                  {filtered.map((player) => {
                    const hasApplication = applications.some(
                      (application) => application.player_id === player.player_id
                    );
                    const registered = player.registration_status === "verified";
                    const pending = player.registration_status === "pending";
                    const expanded = expandedId === player.player_id;
                    const fullName = `${player.first_name} ${player.last_name}`;
                    const relationship = player.relationship === "self"
                      ? "My player profile"
                      : player.relationship === "parent" ? "Parent" : "Guardian";
                    const toggle = () => setExpandedId((current) =>
                      current === player.player_id ? null : player.player_id
                    );
                    return (
                      <View key={player.player_id}>
                        <View style={[styles.row, { borderBottomColor: theme.border }]}>
                          <Pressable style={[styles.nameColumn, styles.playerHeader]} onPress={toggle}
                            accessibilityRole="button" accessibilityLabel={`Details for ${fullName}`}
                            accessibilityState={{ expanded }}>
                            <View style={styles.avatar}>
                              <Text style={styles.initials}>{player.first_name.charAt(0)}{player.last_name.charAt(0)}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.nameLink}>{fullName}</Text>
                              <Text style={[styles.small, { color: theme.text }]}>{relationship}</Text>
                            </View>
                          </Pressable>
                          <View style={styles.idColumn}>
                            <Text selectable style={[styles.small, { color: theme.text }]}>{player.registration_number ?? "Not issued"}</Text>
                          </View>
                          <View style={styles.statusColumn}>
                            <Text style={[styles.status, { color: registered ? "#15803d" : pending ? "#a16207" : "#64748b" }]}>
                              {registered ? "Approved" : pending ? "Pending" : "Not registered"}
                            </Text>
                          </View>
                          <Pressable style={styles.arrowColumn} onPress={toggle} accessibilityRole="button"
                            accessibilityLabel={`${expanded ? "Collapse" : "Expand"} ${fullName}`} accessibilityState={{ expanded }}>
                            <Text style={[styles.arrow, { color: theme.text }]}>{expanded ? "⌄" : "›"}</Text>
                          </Pressable>
                        </View>
                        {expanded && (
                          <View style={[styles.details, { borderBottomColor: theme.border, backgroundColor: theme.background }]}>
                            <Text style={[styles.name, { color: theme.text }]}>{fullName}</Text>
                            <Text style={[styles.description, { color: theme.text }]}>Relationship: {relationship}</Text>
                            <Text style={[styles.description, { color: theme.text }]}>
                              {player.registration_number ? `Permanent PBA ID: ${player.registration_number}` : registered ? "Permanent ID available after account access approval." : "Permanent ID not yet issued."}
                            </Text>
                            {player.account_link_status !== "active" && (
                              <Text style={[styles.description, { color: theme.text }]}>Account relationship awaiting approval.</Text>
                            )}
                            {hasApplication && (
                              <Pressable accessibilityRole="button" style={styles.button} onPress={() => router.push("/identity-verification")}>
                                <Text style={styles.buttonText}>View registration application</Text>
                              </Pressable>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 48,
  },
  content: {
    width: "100%",
    maxWidth: 850,
    alignSelf: "center",
    gap: 16,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
  },
  heading: {
    fontSize: 20,
    fontWeight: "700",
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  search: {
    backgroundColor: "#ffffff",
    borderColor: "#cbd5e1",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: "#0f172a",
  },
  card: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },
  playerHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#e8f1ff",
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0066ff",
  },
  name: {
    color: "#0f172a",
    fontSize: 19,
    fontWeight: "700",
  },
  description: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 20,
  },
  table: { minWidth: 540, borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1 },
  nameColumn: { width: 220, paddingRight: 8 },
  idColumn: { width: 120, paddingRight: 8 },
  statusColumn: { width: 130, paddingRight: 8 },
  arrowColumn: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  columnHeading: { fontSize: 13, fontWeight: "700" },
  nameLink: { color: "#0066ff", fontSize: 15, fontWeight: "700", textDecorationLine: "underline" },
  small: { fontSize: 13 },
  arrow: { fontSize: 24 },
  details: { padding: 16, gap: 8, borderBottomWidth: 1 },
  status: {
    fontSize: 15,
    fontWeight: "700",
  },
  button: {
    backgroundColor: "#0066ff",
    padding: 14,
    borderRadius: 10,
  },
  buttonText: {
    color: "#ffffff",
    fontWeight: "700",
    textAlign: "center",
  },
  error: {
    color: "#dc2626",
    fontSize: 15,
  },
});
