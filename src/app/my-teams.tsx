import { ChildSchedule, getChildTeams, type ChildTeam } from "../components/ChildFootball";
import OutstandingTasks from "../components/OutstandingTasks";
import { useCallback, useState } from "react";
import {
  Redirect,
  useFocusEffect,
  useRouter,
} from "expo-router";

import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { useAppTheme } from "../hooks/useAppTheme";
import ActionButton from "../components/ActionButton";

type PermanentTeam = {
  id: string;
  name: string;
  sport: string;
  age_group: string;
  season: string;
  primary_colour: string;
  secondary_colour: string;
  joining_code: string;
  status: string;
};

type StaffMembership = {
  team_id: string;
  role: "manager" | "assistant_manager";
};

type ManagedTeam = PermanentTeam & {
  role: StaffMembership["role"];
};

export default function MyTeamsScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();

  const {
    session,
    user,
    profile,
    isLoading,
    isPasswordRecovery,
  } = useAuth();

  const userId = user?.id;

  const [children, setChildren] = useState<ChildTeam[]>([]);
  const [teams, setTeams] = useState<ManagedTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [loadedFor, setLoadedFor] =
    useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void reload; // Explicit refresh token.
      let active = true;

      setTeams([]);
      setChildren([]);
      setError("");
      setLoading(true);
      setLoadedFor(null);

      async function loadTeams() {
        if (!userId || isPasswordRecovery) {
          if (active) setLoading(false);
          return;
        }

        try {
          const childTeams = await getChildTeams();
          if (active) setChildren(childTeams);
          const {
            data: membershipData,
            error: membershipError,
          } = await supabase
            .from("team_staff")
            .select("team_id, role")
            .eq("user_id", userId)
            .eq("status", "active");

          if (membershipError) {
            throw new Error(membershipError.message);
          }

          const memberships =
            (membershipData ?? []) as StaffMembership[];

          if (!memberships.length) {
            if (active) {
              setTeams([]);
              setLoadedFor(userId);
            }
            return;
          }

          const {
            data: teamData,
            error: teamError,
          } = await supabase
            .from("teams")
            .select(
              "id, name, sport, age_group, season, primary_colour, secondary_colour, joining_code, status"
            )
            .in(
              "id",
              memberships.map((item) => item.team_id)
            )
            .eq("status", "active")
            .order("name", { ascending: true });

          if (teamError) {
            throw new Error(teamError.message);
          }

          const roles = new Map(
            memberships.map((item) => [
              item.team_id,
              item.role,
            ])
          );

          const result: ManagedTeam[] = [];

          for (const team of
            (teamData ?? []) as PermanentTeam[]) {
            const role = roles.get(team.id);

            if (role) {
              result.push({ ...team, role });
            }
          }

          if (active) {
            setTeams(result);
            setLoadedFor(userId);
          }

        } catch (value) {
          if (active) {
            setError(
              value instanceof Error
                ? value.message
                : "Unable to load your teams."
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      void loadTeams();

      return () => {
        active = false;
      };
    }, [userId, isPasswordRecovery, reload])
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

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
  ];

  const visibleTeams =
    loadedFor === userId ? teams : [];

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

      <Text style={[
        styles.heading,
        { color: theme.text },
      ]}>
        My Teams
      </Text>

      <Text style={{ color: theme.secondaryText }}>
        View your registered teams and coaching
        memberships.
      </Text>

      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <View style={cardStyle}>
          <Text style={{ color: theme.danger }}>
            {error}
          </Text>

          <ActionButton
            label="Retry"
            onPress={() =>
              setReload((current) => current + 1)
            }
            variant="neutral"
          />
        </View>
      ) : visibleTeams.length === 0 && children.length === 0 ? (
        <View style={cardStyle}>
          <Text style={[
            styles.cardTitle,
            { color: theme.text },
          ]}>
            No teams yet
          </Text>

          <Text style={{ color: theme.secondaryText }}>
            Your coaching memberships and children’s authorised teams will appear here.
          </Text>
        </View>
      ) : (
        <>
          <Text style={{ color: theme.secondaryText }}>
            {new Set([...visibleTeams.map(t=>t.id), ...children.map(c=>c.team_id)]).size} active{" "}
            {new Set([...visibleTeams.map(t=>t.id), ...children.map(c=>c.team_id)]).size === 1
              ? "team"
              : "teams"}
          </Text>

          {visibleTeams.map((team) => (
            <View key={team.id} style={cardStyle}>
              <View style={styles.teamHeader}>
                <View style={[
                  styles.badge,
                  {
                    backgroundColor: team.primary_colour,
                    borderColor: team.secondary_colour,
                  },
                ]}>
                  <Text style={styles.badgeIcon}>⚽</Text>
                </View>

                <View style={styles.teamInfo}>
                  <Text style={[
                    styles.cardTitle,
                    { color: theme.text },
                  ]}>
                    {team.name}
                  </Text>

                  <Text style={{
                    color: theme.secondaryText,
                  }}>
                    {team.age_group} · {team.season}
                  </Text>

                  <Text style={{
                    color: theme.primary,
                    fontWeight: "600",
                  }}>
                    {team.role === "manager"
                      ? "Manager"
                      : "Assistant Manager"}
                  </Text>
                </View>
              </View>

              <View style={[
                styles.codeBox,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}>
                <Text style={{
                  color: theme.secondaryText,
                }}>
                  Team joining code
                </Text>

                <Text selectable style={[
                  styles.code,
                  { color: theme.text },
                ]}>
                  {team.joining_code}
                </Text>
              </View>

              <>
              <OutstandingTasks teamId={team.id} />
              <ActionButton
                label="Open Team Dashboard"
                onPress={() =>
                  router.push({
                    pathname: "/permanent-team-dashboard",
                    params: { teamId: team.id },
                  })
                }
                variant="primary"
              />
              </>
              {children.filter(c => c.team_id === team.id).map(c => <ChildSchedule key={c.membership_id} child={c} />)}
            </View>
          ))}
          {Array.from(new Set(children.filter(c => !visibleTeams.some(t => t.id === c.team_id)).map(c => c.team_id))).map(id => {
            const members = children.filter(c => c.team_id === id);
            return <View key={id} style={cardStyle}>
              <Text style={[styles.cardTitle,{color:theme.text}]}>{members[0].team_name}</Text>
              <Text style={{color:theme.secondaryText}}>{members[0].age_group} · {members[0].season}</Text>
              {members.map(c => <View key={c.membership_id} style={{gap:8}}><Text style={{color:theme.text}}>{c.relationship === 'parent' ? 'Parent' : 'Guardian'} — {c.first_name} {c.last_name}</Text><ChildSchedule child={c}/></View>)}
            </View>;
          })}
        </>
      )}

      {profile?.preferred_account_type ===
        "manager_coach" && (
        <ActionButton
          label="Create Another Team"
          onPress={() =>
            router.push("/create-permanent-team")
          }
          variant="primary"
        />
      )}

      <ActionButton
        label="Refresh Teams"
        onPress={() =>
          setReload((current) => current + 1)
        }
        variant="neutral"
      />

      <ActionButton
        label="Return to My Account"
        onPress={() => router.replace("/my-account")}
        variant="neutral"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 550,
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
    fontSize: 26,
    fontWeight: "bold",
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 20,
    gap: 14,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: "bold",
  },
  teamHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  badge: {
    width: 62,
    height: 62,
    borderRadius: 12,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeIcon: {
    fontSize: 28,
  },
  teamInfo: {
    flex: 1,
    gap: 5,
  },
  codeBox: {
    borderWidth: 1,
    borderRadius: 9,
    padding: 12,
    gap: 6,
  },
  code: {
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 1,
  },
});
