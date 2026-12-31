
import DashboardCard from "../components/DashboardCard";
import OutstandingTasks from "../components/OutstandingTasks";
import TeamIdentityBanner from "../components/TeamIdentityBanner";
import { useCallback, useState } from "react";
import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";

import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { useAppTheme } from "../hooks/useAppTheme";
import ActionButton from "../components/ActionButton";

type Team = {
  id: string;
  name: string;
  age_group: string;
  season: string;
  sport: string;
  primary_colour: string;
  secondary_colour: string;
  joining_code: string;
};

type TeamRole = "manager" | "assistant_manager";

const MANAGEMENT = [
  { label: "Manage Players", icon: "👥" },
  { label: "Team Calendar", icon: "📅" },
  { label: "Fixtures", icon: "⚽" },
  { label: "Availability", icon: "✅" },
];

const PERFORMANCE = [
  { label: "Voting Leaderboard", icon: "🏆" },
  { label: "Season Statistics", icon: "📊" },
  { label: "Season Awards", icon: "🏅" },
];

export default function PermanentTeamDashboard() {
  const router = useRouter();
  const { theme } = useAppTheme();

  const params = useLocalSearchParams<{
    teamId: string;
  }>();

  const teamId =
    typeof params.teamId === "string"
      ? params.teamId
      : "";

  const {
    session,
    user,
    isLoading,
    isPasswordRecovery,
  } = useAuth();

  const userId = user?.id;

  const [team, setTeam] = useState<Team | null>(null);
  const [role, setRole] = useState<TeamRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [loadedScope, setLoadedScope] = useState("");

  const scope = `${userId ?? ""}:${teamId}`;

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setTeam(null);
      setRole(null);
      setError("");
      setNotice("");
      setLoading(true);
      setLoadedScope("");

      async function loadTeam() {
        if (!userId || isPasswordRecovery) {
          if (active) setLoading(false);
          return;
        }

        if (!teamId) {
          if (active) {
            setError("No team was selected.");
            setLoading(false);
          }
          return;
        }

        try {
          const {
            data: membership,
            error: membershipError,
          } = await supabase
            .from("team_staff")
            .select("role")
            .eq("team_id", teamId)
            .eq("user_id", userId)
            .eq("status", "active")
            .maybeSingle();

          if (membershipError) {
            throw new Error(membershipError.message);
          }

          if (
            !membership ||
            !["manager", "assistant_manager"]
              .includes(membership.role)
          ) {
            throw new Error(
              "You do not have permission to manage this team."
            );
          }

          const {
            data,
            error: teamError,
          } = await supabase
            .from("teams")
            .select(
              "id, name, age_group, season, sport, primary_colour, secondary_colour, joining_code"
            )
            .eq("id", teamId)
            .eq("status", "active")
            .maybeSingle();

          if (teamError) {
            throw new Error(teamError.message);
          }

          if (!data) {
            throw new Error(
              "This team is unavailable."
            );
          }

          if (active) {
            setTeam(data as Team);
            setRole(membership.role as TeamRole);
            setLoadedScope(
              `${userId}:${teamId}`
            );
          }
        } catch (value) {
          if (active) {
            setError(
              value instanceof Error
                ? value.message
                : "Unable to load this team."
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      void loadTeam();

      return () => {
        active = false;
      };
    }, [userId, teamId, isPasswordRecovery, reload])
  );

  if (isLoading) {
    return <ActivityIndicator color={theme.primary} />;
  }

  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  if (isPasswordRecovery) {
    return <Redirect href="/reset-password" />;
  }

  const visibleTeam =
    loadedScope === scope ? team : null;

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
  ];

  function comingSoon(label: string) {
    setNotice(
      `${label} will be connected in a later development stage.`
    );
  }

  function renderTiles(items: { label: string; icon: string }[]) {
    return <View style={styles.grid}>
      {items.map((item) => {
        const enabled = MANAGEMENT.some(entry => entry.label === item.label);
        const icons = {
          "Manage Players": "people-outline",
          "Team Calendar": "calendar-outline",
          "Fixtures": "football-outline",
          "Availability": "checkbox-outline",
          "Voting Leaderboard": "podium-outline",
          "Season Statistics": "stats-chart-outline",
          "Season Awards": "trophy-outline",
        } as const;
        return <DashboardCard key={item.label} title={item.label}
          subtitle={enabled ? (item.label === "Manage Players" ? "Squad & registration" : "Team operations") : "Coming soon"}
          icon={icons[item.label as keyof typeof icons] ?? "apps-outline"}
          enabled={enabled}
          onPress={() => { if (!enabled || !visibleTeam) return; const pathname = item.label === "Manage Players" ? "/permanent-manage-players" : item.label === "Fixtures" ? "/fixtures" : item.label === "Team Calendar" ? "/team-calendar" : "/availability"; router.push({pathname, params: {teamId: visibleTeam.id}}); }} />;
      })}
    </View>;
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
    >
      <Text style={[
        styles.brand,
        { color: theme.primary },
      ]}>
        PBA
      </Text>

      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : !visibleTeam ? (
        <View style={cardStyle}>
          <Text style={{ color: theme.danger }}>
            {error || "Unable to access this team."}
          </Text>

          <ActionButton
            label="Retry"
            onPress={() =>
              setReload((current) => current + 1)
            }
            variant="neutral"
          />
        </View>
      ) : (
        <>
          <View style={cardStyle}>
            <TeamIdentityBanner
              primaryColour={visibleTeam.primary_colour}
              secondaryColour={visibleTeam.secondary_colour}
            />

            <View style={styles.teamHeader}>
              <View style={[
                styles.badge,
                {
                  backgroundColor:
                    visibleTeam.primary_colour,
                  borderColor:
                    visibleTeam.secondary_colour,
                },
              ]}>
                <Text style={styles.badgeIcon}>
                  ⚽
                </Text>
              </View>

              <View style={styles.teamInfo}>
                <Text style={[
                  styles.heading,
                  { color: theme.text },
                ]}>
                  {visibleTeam.name}
                </Text>

                <Text style={{
                  color: theme.secondaryText,
                }}>
                  {visibleTeam.age_group}
                  {" · "}
                  {visibleTeam.season}
                </Text>

                <Text style={{
                  color: theme.primary,
                  fontWeight: "600",
                }}>
                  {role === "manager"
                    ? "Manager"
                    : "Assistant Manager"}
                </Text>
              </View>
            </View>

            
          </View>

          <View style={cardStyle}>
            <Text style={[
              styles.sectionTitle,
              { color: theme.text },
            ]}>
              Team Management
            </Text>

            {renderTiles(MANAGEMENT)}
          </View>

          <View style={cardStyle}>
            <Text style={[
              styles.sectionTitle,
              { color: theme.text },
            ]}>
              Season Performance
            </Text>

            {renderTiles(PERFORMANCE)}
          </View>

          <View style={cardStyle}>
            <Text style={[
              styles.sectionTitle,
              { color: theme.text },
            ]}>
              Team Settings
            </Text>

            <Text style={{
              color: theme.secondaryText,
            }}>
              Team joining code
            </Text>

            <Text selectable style={[
              styles.code,
              { color: theme.text },
            ]}>
              {visibleTeam.joining_code}
            </Text>

            {role === "manager" && (
              <ActionButton
                label="Team Settings" icon="⚙"
                onPress={() =>
                  router.push({
                    pathname: "/create-permanent-team",
                    params: { teamId: visibleTeam.id },
                  })
                }
                variant="primary"
              />
            )}

            <>
            <OutstandingTasks teamId={visibleTeam.id} />
            <ActionButton
              label="Coaching Staff" icon="♙"
              onPress={() =>
                router.push({ pathname: "/permanent-coaching-staff", params: { teamId: visibleTeam.id } })
              }
              variant="primary"
            />
            </>
          </View>

          {!!notice && (
            <Text
              accessibilityRole="alert"
              style={{ color: theme.secondaryText }}
            >
              {notice}
            </Text>
          )}
        </>
      )}

      <ActionButton
        label="Return to My Teams"
        onPress={() => router.replace("/my-teams")}
        variant="neutral"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    padding: 24,
    paddingBottom: 48,
    gap: 16,
  },
  brand: {
    fontSize: 42,
    fontWeight: "900",
    textAlign: "center",
  },
  heading: {
    fontSize: 24,
    fontWeight: "bold",
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "bold",
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
    gap: 14,
  },
  teamHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  teamInfo: {
    flex: 1,
    gap: 5,
  },
  badge: {
    width: 70,
    height: 70,
    borderRadius: 14,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeIcon: {
    fontSize: 32,
  },
  colourStrip: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    flexDirection: "row",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  tile: {
    width: "48%",
    minHeight: 108,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  tileIcon: {
    fontSize: 28,
  },
  tileLabel: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  code: {
    fontSize: 17,
    fontWeight: "bold",
    letterSpacing: 1,
  },
});

