import PermanentTeamVenues, { blank, fields, formatVenueField, surfaceLabels, venueFieldError, venueFieldLabel } from "../components/PermanentTeamVenues";
import {
  Redirect,
  Stack,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import ActionButton from "../components/ActionButton";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";

const AGE_GROUPS = [
  "Under 5s",
  "Under 6s",
  "Under 7s",
  "Under 8s",
  "Under 9s",
  "Under 10s",
  "Under 11s",
  "Under 12s",
  "Under 13s",
  "Under 14s",
  "Under 15s",
  "Under 16s",
  "Under 17s",
  "Under 18s",
  "Under 19s",
  "Under 21s",
  "Under 23s",
  "Adult",
  "Veterans",
];

const COLOURS = [
  "#0065C8",
  "#202124",
  "#FFFFFF",
  "#DC2626",
  "#16A34A",
  "#FACC15",
  "#F97316",
  "#9333EA",
  "#EC4899",
  "#0EA5E9",
  "#172554",
  "#64748B",
  "#800020",
  "#78350F",
];

function getCurrentSeasonYear() {
  const now = new Date();

  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

function formatSeason(year: number) {
  return `${year}/${String(year + 1).slice(-2)}`;
}

export default function CreatePermanentTeamScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    teamId?: string;
  }>();

  const teamId =
    typeof params.teamId === "string"
      ? params.teamId
      : "";

  const isEditing = !!teamId;
  const { theme } = useAppTheme();

  const { session, isLoading, isPasswordRecovery } = useAuth();

  const currentYear = getCurrentSeasonYear();

  const seasons = [
    formatSeason(currentYear - 1),
    formatSeason(currentYear),
    formatSeason(currentYear + 1),
  ];

  const [name, setName] = useState("");
  const [ageGroup, setAgeGroup] = useState("");
  const [season, setSeason] = useState(formatSeason(currentYear));

  const [primaryColour, setPrimaryColour] = useState("#0065C8");

  const [secondaryColour, setSecondaryColour] = useState("#202124");

  const [validateHome, setValidateHome] = useState(false);
  const [home, setHome] = useState(() => ({...blank(), name: "Home Ground"}));
  const [history, setHistory] = useState<{id:string;previous_name:string;new_name:string;season:string;changed_at:string}[] | null>(null);
  const [historyError, setHistoryError] = useState("");
  async function loadHistory() {
    setHistoryError("");
    const {data,error} = await supabase.rpc("pba_staff_get_team_name_history", {p_team_id:teamId});
    if(error) {setHistoryError(error.message);return;}
    setHistory(data ?? []);
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [createdTeamId, setCreatedTeamId] = useState<string | null>(null);

  const [settingsLoading, setSettingsLoading] =
    useState(isEditing);

  const [settingsReady, setSettingsReady] =
    useState(false);

  const [settingsScope, setSettingsScope] =
    useState("");

  const userId = session?.user.id;

  const scope = `${userId ?? ""}:${teamId}`;

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      // Defer state updates until after the effect has subscribed.
      await Promise.resolve();
      if (!active) return;

      setSettingsReady(false);
      setSettingsScope("");

      if (!isEditing || !userId || isPasswordRecovery) {
        setSettingsLoading(false);
        return;
      }

      setSettingsLoading(true);
      setError("");

      try {
        const {
          data: membership,
          error: membershipError,
        } = await supabase
          .from("team_staff")
          .select("role")
          .eq("team_id", teamId)
          .eq("user_id", userId!)
          .eq("status", "active")
          .maybeSingle();

        if (membershipError) throw membershipError;

        if (membership?.role !== "manager") {
          throw new Error(
            "Only an active manager can edit team settings."
          );
        }

        const { data, error } = await supabase
          .from("teams")
          .select("name, age_group, season, primary_colour, secondary_colour")
          .eq("id", teamId)
          .eq("status", "active")
          .single();

        if (error) throw error;

        if (active && data) {
          setName(data.name);
          setAgeGroup(data.age_group);
          setSeason(data.season);
          setPrimaryColour(data.primary_colour);
          setSecondaryColour(data.secondary_colour);
          setSettingsScope(scope);
          setSettingsReady(true);
        }
      } catch (value) {
        if (active) {
          setError(
            value instanceof Error
              ? value.message
              : "Unable to load team settings."
          );
        }
      } finally {
        if (active) setSettingsLoading(false);
      }
    }

    void loadSettings();

    return () => {
      active = false;
    };
  }, [teamId, userId, isEditing, isPasswordRecovery, scope]);

  function returnToDashboard() {
    router.replace({
      pathname: "/permanent-team-dashboard",
      params: { teamId },
    });
  }

  async function createTeam() {
    if (busy || createdTeamId || !session || isPasswordRecovery) return;

    if (isEditing &&
        (!settingsReady || settingsScope !== scope)) {
      return;
    }

    setError("");

    if (!name.trim()) {
      setError("Please enter your team name.");
      return;
    }

    if (!ageGroup) {
      setError("Please select an age group.");
      return;
    }

    if (!isEditing) {
      setValidateHome(true);
      if (fields.some(([key]) => venueFieldError(key, home[key]))) return;
    }
    setBusy(true);

    try {
      if (isEditing) {
        const { error } = await supabase.rpc(
          "update_team_settings",
          {
            p_team_id: teamId,
            p_name: name.trim(),
            p_age_group: ageGroup,
            p_primary_colour: primaryColour,
            p_secondary_colour: secondaryColour,
          }
        );

        if (error) {
          setError(error.message);
          return;
        }

        setCreatedTeamId(teamId);
        return;
      }

      const { data, error } = await supabase.rpc("create_independent_team_with_venue", {
        ...Object.fromEntries(fields.map(([key]) => [key === "name" ? "p_venue_name" : `p_${key}`, formatVenueField(key, home[key] ?? "").trim()])),
        p_surface_type: home.surface_type,
        p_name: name.trim(),
        p_age_group: ageGroup,
        p_season: season,
        p_primary_colour: primaryColour,
        p_secondary_colour: secondaryColour,
      });

      if (error) {
        setError(error.message);
        return;
      }

      if (typeof data !== "string" || !data) {
        throw new Error("Team creation could not be confirmed.");
      }

      setCreatedTeamId(data);
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to create your team.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return <ActivityIndicator color={theme.primary} />;
  }

  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  if (isPasswordRecovery) {
    return <Redirect href="/reset-password" />;
  }

  if (isEditing && settingsLoading) {
    return <ActivityIndicator color={theme.primary} />;
  }

  if (isEditing &&
      (!settingsReady || settingsScope !== scope)) {
    return (
      <View style={styles.container}>
        <Text style={{ color: theme.danger }}>
          {error || "Unable to access team settings."}
        </Text>

        <ActionButton
          label="Return to Team Dashboard"
          onPress={returnToDashboard}
          variant="neutral"
        />
      </View>
    );
  }

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
  ];

  function renderColours(selected: string, onSelect: (colour: string) => void) {
    return (
      <View style={styles.options}>
        {COLOURS.map((colour) => (
          <Pressable
            key={colour}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Colour ${colour}`}
            accessibilityState={{
              selected: selected === colour,
            }}
            onPress={() => onSelect(colour)}
            style={[
              styles.colourOption,
              {
                backgroundColor: colour,
                borderColor: selected === colour ? theme.primary : theme.border,
                borderWidth: selected === colour ? 4 : 1,
              },
            ]}
          >
            {selected === colour && (
              <Text
                style={{
                  color:
                    colour === "#FFFFFF" || colour === "#FACC15"
                      ? "#000000"
                      : "#FFFFFF",
                  fontWeight: "bold",
                  fontSize: 20,
                }}
              >
                ✓
              </Text>
            )}
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: isEditing ? "Team Settings" : "Create a Team" }} />
      <Text style={[styles.brand, { color: theme.primary }]}>PBA</Text>

      {createdTeamId ? (
        <View style={cardStyle}>
          <Text style={[styles.heading, { color: theme.text }]}>
            {isEditing
              ? "Team settings saved!"
              : "Team created successfully!"}
          </Text>

          <Text style={[styles.cardTitle, { color: theme.text }]}>
            {name.trim()}
          </Text>

          <Text style={{ color: theme.secondaryText }}>
            {ageGroup} · {season}
          </Text>

          <Text style={{ color: theme.text }}>            {isEditing
              ? "Your team details have been updated."
              : "Your team is now permanently registered and you have been assigned as its manager."}
          </Text>

          <ActionButton
            label={isEditing
              ? "Return to Team Dashboard"
              : "View My Teams"}
            onPress={() => {
              if (isEditing) {
                returnToDashboard();
              } else {
                router.replace("/my-teams");
              }
            }}
            variant="primary"
          />
        </View>
      ) : (
        <>
          <Text style={[styles.heading, { color: theme.text }]}>
            {isEditing
              ? "Team Settings"
              : "Create a Team"}
          </Text>

          <Text style={{ color: theme.secondaryText }}>            {isEditing
              ? "Update your registered team details."
              : "Register your football team and become its manager."}
          </Text>

          <View style={cardStyle}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Team Details
            </Text>

            <Text style={{ color: theme.text }}>Team name</Text>

            <TextInput
              value={name}
              onChangeText={setName}
              onBlur={() =>
                setName((current) =>
                  current.replace(/(^|\s)\p{L}/gu, (letter) =>
                    letter.toUpperCase(),
                  ),
                )
              }
              editable={!busy}
              maxLength={150}
              autoCapitalize="words"
              placeholder="Enter team name"
              placeholderTextColor={theme.secondaryText}
              style={[
                styles.input,
                {
                  color: theme.text,
                  borderColor: theme.border,
                  backgroundColor: theme.background,
                },
              ]}
            />

            <Text style={{ color: theme.text }}>Sport</Text>

            <Text
              style={{
                color: theme.text,
                fontSize: 17,
                fontWeight: "600",
              }}
            >
              ⚽ Football
            </Text>

            <Text style={{ color: theme.text }}>Age group</Text>

            <View style={styles.options}>
              {AGE_GROUPS.map((group) => (
                <Pressable
                  key={group}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: ageGroup === group,
                  }}
                  onPress={() => setAgeGroup(group)}
                  style={[
                    styles.option,
                    {
                      backgroundColor:
                        ageGroup === group ? theme.primary : theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: ageGroup === group ? "#FFFFFF" : theme.text,
                    }}
                  >
                    {group}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={{ color: theme.text }}>Season</Text>

            <View style={styles.options}>
              {(isEditing ? [season] : seasons).map((value) => (
                <Pressable                key={value}
                disabled={busy || isEditing}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: season === value,
                  }}
                  onPress={() => setSeason(value)}
                  style={[
                    styles.option,
                    {
                      backgroundColor:
                        season === value ? theme.primary : theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: season === value ? "#FFFFFF" : theme.text,
                    }}
                  >
                    {value}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={cardStyle}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Team Colours
            </Text>

            <Text style={{ color: theme.text }}>Primary colour</Text>

            {renderColours(primaryColour, setPrimaryColour)}

            <Text style={{ color: theme.text }}>Secondary colour</Text>

            {renderColours(secondaryColour, setSecondaryColour)}

            <View style={styles.preview}>
              <View
                style={{
                  flex: 1,
                  backgroundColor: primaryColour,
                }}
              />
              <View
                style={{
                  flex: 1,
                  backgroundColor: secondaryColour,
                }}
              />
            </View>

            <Text style={{ color: theme.secondaryText }}>
              Team badge uploads will be available in a later update.
            </Text>
          </View>


          {!isEditing && <View style={cardStyle}>
            <Text style={[styles.cardTitle,{color:theme.text}]}>Home Venue *</Text>
            <Text style={{color:theme.secondaryText}}>Used automatically for home fixtures and training. Add separate training venues later.</Text>
            <Text style={{color:theme.secondaryText}}>* Required fields</Text>
            {fields.map(([key,label])=><View key={key} style={{gap:4}}>
              <Text style={{color:theme.text}}>{venueFieldLabel(key,label)}</Text>
              <TextInput value={home[key]??""} editable={!busy} onChangeText={value=>setHome(h=>({...h,[key]:formatVenueField(key,value)}))} autoCapitalize={key==="postcode"?"characters":key==="meeting_point"||key==="instructions"?"sentences":"words"} style={[styles.input,{color:theme.text,borderColor:validateHome&&venueFieldError(key,home[key])?theme.danger:theme.border,backgroundColor:theme.background}]}/>
              {validateHome&&!!venueFieldError(key,home[key])&&<Text accessibilityRole="alert" style={{color:theme.danger}}>{venueFieldError(key,home[key])}</Text>}
            </View>)}
            <Text style={{color:theme.text}}>Playing surface</Text>
            <View style={styles.options}>{Object.entries(surfaceLabels).map(([value,label])=><ActionButton key={value} label={label} disabled={busy} variant={home.surface_type===value?"primary":"neutral"} onPress={()=>setHome(h=>({...h,surface_type:value}))}/>)}</View>
          </View>}
          {isEditing && <View style={cardStyle} key={scope+":history"}>
            <ActionButton label="View team name history" variant="neutral" onPress={()=>void loadHistory()}/>
            {!!historyError&&<Text style={{color:theme.danger}}>{historyError}</Text>}
            {history?.length===0&&<Text style={{color:theme.secondaryText}}>No recorded name changes.</Text>}
            {history?.map(h=><View key={h.id}><Text style={{color:theme.text}}>{h.previous_name} → {h.new_name}</Text><Text style={{color:theme.secondaryText}}>{new Date(h.changed_at).toLocaleDateString("en-GB")} · {h.season}</Text></View>)}
          </View>}
          {isEditing && <View style={cardStyle}><PermanentTeamVenues key={scope} teamId={teamId} /></View>}
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: theme.danger }}>
              {error}
            </Text>
          )}

          {busy && <ActivityIndicator color={theme.primary} />}

          <ActionButton
            label={busy
              ? "Saving..."
              : isEditing
                ? "Save Changes"
                : "Create Team"}
            onPress={createTeam}
            variant="primary"
          />

          <Text
            style={{
              color: theme.secondaryText,
              textAlign: "center",
            }}
          >            {isEditing
              ? "Your existing team identity and season will remain unchanged."
              : "You will automatically become the team manager."}
          </Text>

          <ActionButton
            label="Cancel"
            onPress={() => {
              if (!busy) {
                if (isEditing) {
                  returnToDashboard();
                } else {
                  router.replace("/my-account");
                }
              }
            }}
            variant="neutral"
          />
        </>
      )}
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
    fontSize: 18,
    fontWeight: "bold",
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  option: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  colourOption: {
    width: 42,
    height: 42,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  preview: {
    flexDirection: "row",
    height: 48,
    borderRadius: 10,
    overflow: "hidden",
  },
});
