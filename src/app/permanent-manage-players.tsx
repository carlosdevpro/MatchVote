import { ManagerChildRequests, TeamRequestSettings } from "../components/ChildFootball";
import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import ActionButton from "../components/ActionButton";
import ConfirmationModal from "../components/ConfirmationModal";
import FormModal from "../components/FormModal";
import RegistrationRequestModal from "../components/RegistrationRequestModal";
import TeamIdentityBanner from "../components/TeamIdentityBanner";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import {
  resendPlayerInvitation,
  sendPlayerInvitation,
  sendTeamInvitation,
  type InvitationRelationship,
  type InvitationType,
} from "../lib/playerInvitations";
import {
  birthDateOptions,
  capitalisePlayerName,
  formatBirthDate,
} from "../lib/playerRegistrationFormatting";
import { supabase } from "../lib/supabase";
type Outstanding = {
  invitation_id: string;
  invitation_type: InvitationType;
  player_name: string | null;
  recipient_email: string;
  relationship: string;
  status: string;
  expires_at: string;
  registration_request_status: string | null;
};
type Incoming = {
  request_id: string;
  first_name: string;
  last_name: string;
  registration_type: string;
  relationship: string;
  submitted_by_name: string;
  status: string;
};

const POSITIONS: Record<string, string> = {
  GK: "Goalkeeper",
  CB: "Centre Back",
  LB: "Left Back",
  RB: "Right Back",
  LWB: "Left Wing Back",
  RWB: "Right Wing Back",
  CDM: "Holding Midfielder",
  CM: "Central Midfielder",
  B2B: "Box-to-Box Midfielder",
  CAM: "Attacking Midfielder",
  LM: "Left Midfielder",
  RM: "Right Midfielder",
  LW: "Left Winger",
  RW: "Right Winger",
  CF: "Centre Forward",
  ST: "Striker",
  UT: "Utility Player",
};
const PRIMARY_POSITIONS: Record<string, string> = {
  GK: "Goalkeeper",
  DEF: "Defender",
  MID: "Midfielder",
  ATT: "Attacker",
};
function primaryPositionLabel(code: string) {
  return PRIMARY_POSITIONS[code] ?? positionLabel(code);
}
const legacyPositions: Record<string, string> = {
  Goalkeeper: "GK",
  Defender: "DEF",
  Midfielder: "MID",
  Forward: "ATT",
  "Utility Player": "UT",
};
function positionLabel(code: string) {
  if (PRIMARY_POSITIONS[code] && code !== "GK") return PRIMARY_POSITIONS[code];
  return POSITIONS[code] ? `${POSITIONS[code]} (${code})` : code;
}

type Player = {
  player_id: string;
  membership_id: string;
  registration_number: string | null;
  registration_status: string;
  additional_positions: string[];
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  shirt_number: number | null;
  position: string | null;
  status: string;
};
type Request = {
  request_id: string;
  registration_number: string;
  status: string;
};
type Team = {
  id: string;
  name: string;
  season: string;
  age_group: string;
  primary_colour: string;
  secondary_colour: string;
};
type Form = "new" | "existing" | "edit" | null;
export default function PermanentManagePlayers() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { session, user, isLoading, isPasswordRecovery } = useAuth();
  const params = useLocalSearchParams<{ teamId: string }>();
  const teamId = typeof params.teamId === "string" ? params.teamId : "";
  const scope = `${user?.id ?? ""}:${teamId}`;
  const [loaded, setLoaded] = useState("");
  const [team, setTeam] = useState<Team | null>(null);
  const [manager, setManager] = useState(false);
  const [childCount, setChildCount] = useState(0);
  const [players, setPlayers] = useState<Player[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const loadScope = `${scope}:${reload}`;
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<Form>(null);
  const [editing, setEditing] = useState<Player | null>(null);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [dob, setDob] = useState("");
  const [shirt, setShirt] = useState("");
  const [position, setPosition] = useState("");
  const [additional, setAdditional] = useState<string[]>([]);
  const [legacyUnresolved, setLegacyUnresolved] = useState(false);
  const [positionMenu, setPositionMenu] = useState<
    "primary" | "additional" | null
  >(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const generation = useRef(0);
  const [confirm, setConfirm] = useState<{
    id: string;
    kind: "remove" | "withdraw";
    name: string;
  } | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [invite, setInvite] = useState<Player | null>(null);
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState("parent");
  const [teamInvite, setTeamInvite] = useState(false);
  const [outstanding, setOutstanding] = useState<Outstanding[]>([]);
  const [incoming, setIncoming] = useState<Incoming[]>([]);
  const [registrationId, setRegistrationId] = useState<string | null>(null);
  const [page, setPage] = useState<
    | "main"
    | "active"
    | "archived"
    | "requests"
    | "invitations"
    | "incoming"
    | "membership"
  >("main");
  const pageScope = useRef(scope);
  const transition = useRef(new Animated.Value(1)).current;
  const direction = useRef(1);
  const reducedMotion = useRef(true);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) reducedMotion.current = value;
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (value) => {
        reducedMotion.current = value;
      },
    );
    return () => {
      active = false;
      subscription.remove();
      transition.stopAnimation();
    };
  }, [transition]);

  useEffect(() => {
    if (reducedMotion.current) {
      transition.setValue(1);
      return;
    }
    const animation = Animated.timing(transition, {
      toValue: 1,
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [page, transition]);

  function navigatePage(target: typeof page, back = false) {
    if (target === page) return;
    transition.stopAnimation();
    direction.current = back ? -1 : 1;
    transition.setValue(reducedMotion.current ? 1 : 0);
    setPage(target);
  }
  const [invitationLoadError, setInvitationLoadError] = useState("");
  const [invitationConfirm, setInvitationConfirm] = useState<{
    id: string;
    type: InvitationType;
    action: "cancel" | "resend" | "approve" | "reject";
  } | null>(null);
  const [inviteError, setInviteError] = useState("");

  const [birthYearChoice, setBirthYearChoice] = useState("");
  const birthOptions = birthDateOptions(dob);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      generation.current++;
      if (pageScope.current !== scope) {
        pageScope.current = scope;
        setPage("main");
      }
      setSelectedPlayer(null);
      setRegistrationId(null);
      setInvite(null);
      setTeamInvite(false);
      setEmail("");
      setInviteError("");
      setOutstanding([]);
      setIncoming([]);
      setInvitationConfirm(null);
      setInvitationLoadError("");
      setLoaded("");
      setTeam(null);
      setPlayers([]);
      setRequests([]);
      setChildCount(0);
      setForm(null);
      setConfirm(null);
      setError("");
      setLoading(true);
      async function load() {
        try {
          if (!user?.id || !teamId || isPasswordRecovery) return;
          const m = await supabase
            .from("team_staff")
            .select("role")
            .eq("team_id", teamId)
            .eq("user_id", user.id)
            .eq("status", "active")
            .maybeSingle();
          if (
            m.error ||
            !m.data ||
            !["manager", "assistant_manager"].includes(m.data.role)
          )
            throw new Error("You do not have permission to manage this team.");
          const t = await supabase
            .from("teams")
            .select(
              "id, name, season, age_group, primary_colour, secondary_colour",
            )
            .eq("id", teamId)
            .eq("status", "active")
            .single();
          if (t.error) throw t.error;
          const [p, r] = await Promise.all([
            supabase.rpc("get_team_players_with_positions", {
              p_team_id: teamId,
            }),
            supabase.rpc("get_team_player_requests", { p_team_id: teamId }),
          ]);
          if (p.error) throw p.error;
          if (r.error) throw r.error;
          if (m.data.role === "manager") {
            const [i, q, c] = await Promise.all([
              supabase.rpc("get_team_outstanding_player_invitations", {
                p_team_id: teamId,
              }),
              supabase.rpc("get_team_invitation_registration_requests", {
                p_team_id: teamId,
              }),
              supabase.rpc("pba_get_incoming_child_team_requests", { p_team_id: teamId }),
            ]);
            if (active) {
              setChildCount(c.error ? 0 : (c.data ?? []).length);
              setOutstanding((i.data ?? []) as Outstanding[]);
              setIncoming((q.data ?? []) as Incoming[]);
              if (i.error || q.error)
                setInvitationLoadError("Unable to load invitation records.");
            }
          }
          if (active) {
            setTeam(t.data as Team);
            setManager(m.data.role === "manager");
            setPlayers((p.data ?? []) as Player[]);
            setRequests((r.data ?? []) as Request[]);
            setLoaded(loadScope);
          }
        } catch (e) {
          if (active) setError(message(e));
        } finally {
          if (active) setLoading(false);
        }
      }
      void load();
      return () => {
        active = false;
        generation.current++;
      };
    }, [scope, teamId, user?.id, isPasswordRecovery, loadScope]),
  );
  function message(e: unknown) {
    return typeof e === "object" && e !== null && "message" in e
      ? String(e.message)
      : "Unable to complete this action.";
  }
  function open(kind: Form, p?: Player) {
    setError("");
    setNotice("");
    setEditing(p ?? null);
    setFirst("");
    setLast("");
    setDob("");
    setBirthYearChoice("");
    setShirt(p?.shirt_number == null ? "" : String(p.shirt_number));
    const previous = p?.position ?? "";
    setPosition(
      (PRIMARY_POSITIONS[previous] || POSITIONS[previous]) ? previous : (legacyPositions[previous] ?? ""),
    );
    setAdditional(p?.additional_positions ?? []);
    setLegacyUnresolved(
      !!previous && !PRIMARY_POSITIONS[previous] && !POSITIONS[previous] && !legacyPositions[previous],
    );
    setPositionMenu(null);
    setCode("");
    setForm(kind);
  }
  async function mutate(
    fn: () => PromiseLike<{ error: unknown }>,
    success: string,
  ) {
    if (lock.current || loaded !== loadScope) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    const g = generation.current;
    try {
      const result = await fn();
      if (result.error) throw result.error;
      if (g === generation.current) {
        setForm(null);
        setConfirm(null);
        setNotice(success);
        setReload((x) => x + 1);
      }
    } catch (e) {
      if (g === generation.current) {
        setConfirm(null);
        setError(message(e));
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function save() {
    if (form === "edit" && legacyUnresolved) {
      setError(
        "Please select a primary position or Not assigned to replace the previous position.",
      );
      return;
    }
    const n = shirt.trim() === "" ? null : Number(shirt);
    if (
      form !== "existing" &&
      n !== null &&
      (!/^\d+$/.test(shirt.trim()) || !Number.isInteger(n) || n < 0 || n > 999)
    ) {
      setError("Enter a shirt number from 0 to 999.");
      return;
    }
    if (form === "new") {
      if (!first.trim() || !last.trim()) {
        setError("Enter both names.");
        return;
      }
      let iso: string | null = null;
      if (dob.trim()) {
        if (!birthOptions.length) {
          setError("Enter a valid date of birth or leave it blank.");
          return;
        }
        iso = birthOptions.length === 1 ? birthOptions[0] : birthYearChoice;
        if (!birthOptions.includes(iso)) {
          setError("Please select the full birth year.");
          return;
        }
      }
      void mutate(
        () =>
          supabase.rpc("register_team_player_positions", {
            p_team_id: teamId,
            p_first_name: capitalisePlayerName(first.trim()),
            p_last_name: capitalisePlayerName(last.trim()),
            p_date_of_birth: iso,
            p_shirt_number: n,
            p_position: position || null,
            p_additional_positions: additional,
          }),
        "Player registered successfully.",
      );
    } else if (form === "existing") {
      if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code.trim().toUpperCase())) {
        setError("Enter a valid eight-character registration number.");
        return;
      }
      void mutate(
        () =>
          supabase.rpc("request_existing_team_player", {
            p_team_id: teamId,
            p_registration_number: code,
          }),
        "Membership request submitted.",
      );
    } else if (form === "edit" && editing) {
      void mutate(
        () =>
          supabase.rpc("update_team_player_positions", {
            p_membership_id: editing.membership_id,
            p_shirt_number: n,
            p_position: position || null,
            p_additional_positions: additional,
          }),
        "Player updated.",
      );
    }
  }
  if (isLoading) return <ActivityIndicator color={theme.primary} />;
  if (!session) return <Redirect href="/sign-in" />;
  if (isPasswordRecovery) return <Redirect href="/reset-password" />;
  const card = [
    styles.card,
    { backgroundColor: theme.surface, borderColor: theme.border },
  ];
  const heading = [styles.heading, { color: theme.text }];
  function field(
    label: string,
    value: string,
    change: (v: string) => void,
    placeholder: string,
    maxLength: number,
  ) {
    return (
      <View style={{ gap: 6 }}>
        <Text style={{ color: theme.text, fontWeight: "600" }}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={change}
          placeholder={placeholder}
          placeholderTextColor={theme.secondaryText}
          maxLength={maxLength}
          autoCapitalize={
            label === "First name" || label === "Last name" ? "words" : "none"
          }
          keyboardType={
            label === "Date of birth (optional)" || label === "Shirt number (optional)"
              ? "number-pad"
              : "default"
          }
          editable={!busy}
          style={[
            styles.input,
            {
              color: theme.text,
              borderColor: theme.border,
              backgroundColor: theme.background,
            },
          ]}
        />
      </View>
    );
  }
  async function generateInvitation() {
    if (
      (!invite && !teamInvite) ||
      !manager ||
      lock.current ||
      loaded !== loadScope
    )
      return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setInviteError("Enter a valid email address.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setInviteError("");
    setNotice("");
    const g = generation.current;
    try {
      const result = invite
        ? await sendPlayerInvitation(
            invite.membership_id,
            email.trim(),
            relationship as InvitationRelationship,
          )
        : await sendTeamInvitation(
            teamId,
            email.trim(),
            relationship as InvitationRelationship,
          );
      if (g !== generation.current) return;
      if (result.success && result.email_sent)
        setNotice("Invitation sent to the development test inbox.");
      else if (result.invitation_created)
        setNotice(
          "Invitation created, but email delivery failed. Use Outstanding Invitations to resend.",
        );
      else throw new Error(result.error || "Unable to send invitation.");
      setInvite(null);
      setTeamInvite(false);
      setEmail("");
      setPage("invitations");
      setReload((x) => x + 1);
    } catch (e) {
      if (g === generation.current) setInviteError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function changeInvitation() {
    const c = invitationConfirm;
    if (!c || !manager || lock.current || loaded !== loadScope) return;
    if (c.action === "cancel") {
      setInvitationConfirm(null);
      await mutate(
        () =>
          supabase.rpc("cancel_development_player_invitation", {
            p_invitation_id: c.id,
            p_invitation_type: c.type,
          }),
        "Invitation cancelled.",
      );
      return;
    }
    if (c.action === "approve" || c.action === "reject") {
      setInvitationConfirm(null);
      await mutate(
        () =>
          supabase.rpc("review_team_invitation_registration", {
            p_request_id: c.id,
            p_approve: c.action === "approve",
          }),
        c.action === "approve"
          ? "Registration approved. New identities still require independent verification."
          : "Registration declined.",
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    const g = generation.current;
    try {
      const result = await resendPlayerInvitation(c.id, c.type);
      if (g !== generation.current) return;
      if (result.success && result.email_sent)
        setNotice("Replacement invitation sent to the development test inbox.");
      else if (result.invitation_created)
        setNotice("Replacement created, but email delivery failed.");
      else throw new Error(result.error || "Unable to resend invitation.");
      setReload((x) => x + 1);
    } catch (e) {
      if (g === generation.current) setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
      if (g === generation.current) setInvitationConfirm(null);
    }
  }
  const pending = incoming.filter((i) => i.status === "pending").length;
  function menu(label: string, target: typeof page, count = 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          label + (count ? `, ${count} requiring attention` : "")
        }
        disabled={busy}
        onPress={() => navigatePage(target)}
        style={[
          card,
          {
            flexDirection: "row",
            alignItems: "center",
            opacity: busy ? 0.5 : 1,
          },
        ]}
      >
        <Text
          style={{
            color: theme.text,
            fontWeight: "700",
            flex: 1,
            textAlign: "center",
          }}
        >
          {label}
        </Text>
        {count > 0 && (
          <View
            style={{
              backgroundColor: theme.danger,
              borderRadius: 12,
              minWidth: 24,
              padding: 4,
            }}
          >
            <Text
              style={{
                color: "white",
                fontWeight: "bold",
                textAlign: "center",
              }}
            >
              {count}
            </Text>
          </View>
        )}
        <Text style={{ color: theme.secondaryText, fontSize: 22 }}>›</Text>
      </Pressable>
    );
  }
  function playerCard(p: Player) {
    return (
      <Pressable
        key={p.membership_id}
        accessibilityRole="button"
        disabled={busy}
        onPress={() => setSelectedPlayer(p)}
        style={[
          card,
          {
            padding: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          },
        ]}
      >
        <Text
          style={{
            color: theme.text,
            fontSize: 16,
            fontWeight: "600",
            flex: 1,
          }}
        >
          {p.first_name} {p.last_name}
        </Text>
        <Text style={{ color: theme.secondaryText, fontSize: 22 }}>›</Text>
      </Pressable>
    );
  }
  function playerDetails(p: Player) {
    return (
      <View style={{ gap: 12 }}>
        <Text selectable style={{ color: theme.primary, fontWeight: "bold" }}>
          {p.registration_status === "verified"
            ? p.registration_number
            : "Registration pending"}
        </Text>
        <Text style={{ color: theme.secondaryText }}>
          Shirt: {p.shirt_number ?? "Not set"} ·{" "}
          {p.position ? primaryPositionLabel(p.position) : "Position not set"}
        </Text>
        {!!p.additional_positions?.length && (
          <Text style={{ color: theme.secondaryText }}>
            Additional: {p.additional_positions.map(positionLabel).join(", ")}
          </Text>
        )}
        {p.date_of_birth === null && (
          <Text style={{ color: theme.secondaryText }}>
            Date of birth: Not provided. Registration invitations require a later identity-details update.
          </Text>
        )}
        {p.status === "active" && (
          <>
            {manager && p.registration_status !== "verified" && p.date_of_birth !== null && (
              <ActionButton
                label="Invite to Register"
                disabled={busy}
                onPress={() => {
                  setSelectedPlayer(null);
                  setInvite(p);
                  setEmail("");
                  setRelationship("parent");
                  setTeamInvite(false);
                  setInviteError("");
                }}
              />
            )}
            <ActionButton
              label="Edit Player"
              disabled={busy}
              onPress={() => {
                setSelectedPlayer(null);
                open("edit", p);
              }}
            />
            {manager && (
              <ActionButton
                label="Archive Player"
                variant="danger"
                disabled={busy}
                onPress={() => {
                  setSelectedPlayer(null);
                  setConfirm({
                    id: p.membership_id,
                    kind: "remove",
                    name: `${p.first_name} ${p.last_name}`,
                  });
                }}
              />
            )}
          </>
        )}
        <ActionButton
          label="Close"
          variant="neutral"
          disabled={busy}
          onPress={() => setSelectedPlayer(null)}
        />
      </View>
    );
  }
  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.brand, { color: theme.primary }]}>PBA</Text>
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : loaded === loadScope && team ? (
        <>
          <View style={card}>
            <TeamIdentityBanner
              primaryColour={team.primary_colour}
              secondaryColour={team.secondary_colour}
            />
            <Text style={heading}>{team.name}</Text>
            <Text style={{ color: theme.secondaryText }}>
              {team.age_group} · {team.season}
            </Text>
          </View>
          {!!notice && (
            <Text accessibilityRole="alert" style={{ color: theme.success }}>
              {notice}
            </Text>
          )}
          <Animated.View
            style={{
              gap: 16,
              opacity: transition.interpolate({
                inputRange: [0, 1],
                outputRange: [0.25, 1],
              }),
              transform: [
                {
                  translateX: transition.interpolate({
                    inputRange: [0, 1],
                    outputRange: [24 * direction.current, 0],
                  }),
                },
              ],
            }}
          >
            {page !== "main" && (
              <ActionButton
                label={
                  (
                    ["invitations", "incoming", "membership"] as string[]
                  ).includes(page)
                    ? "Return to Requests"
                    : "Return to Manage Players"
                }
                variant="neutral"
                disabled={busy}
                onPress={() =>
                  navigatePage(
                    (
                      ["invitations", "incoming", "membership"] as string[]
                    ).includes(page)
                      ? "requests"
                      : "main",
                    true,
                  )
                }
              />
            )}
            {page === "main" && (
              <View style={card}>
                <Text style={heading}>Manage Players</Text>
                <ActionButton
                  label="Register New Player"
                  disabled={busy}
                  onPress={() => open("new")}
                />
                <ActionButton
                  label="Add Existing Player"
                  disabled={busy}
                  onPress={() => open("existing")}
                />
                {manager && (
                  <>
                    <ActionButton
                      label="Invite Player to Join Team"
                      disabled={busy}
                      onPress={() => {
                        setInvite(null);
                        setTeamInvite(true);
                        setEmail("");
                        setRelationship("parent");
                        setInviteError("");
                      }}
                    />
                  </>
                )}
                {menu(
                  `Active Squad (${players.filter((p) => p.status === "active").length})`,
                  "active",
                )}
                {menu("Player Requests", "requests", pending + childCount)}
                {menu(
                  `Archived Players (${players.filter((p) => p.status === "archived").length})`,
                  "archived",
                )}
              </View>
            )}
            {page === "requests" && (
              <View style={card}>
                <Text style={heading}>Player Requests</Text>
                {manager && <TeamRequestSettings key={`settings:${scope}`} teamId={teamId} />}
                {manager && <ManagerChildRequests key={scope} teamId={teamId} onReviewed={() => setReload(x => x + 1)} />}
                {manager &&
                  menu(
                    `Outstanding Invitations (${outstanding.filter((i) => i.status === "pending").length})`,
                    "invitations",
                  )}
                {manager && menu("Incoming Registrations", "incoming", pending)}
                {menu(
                  `Membership Requests (${requests.filter((r) => r.status === "pending").length} pending)`,
                  "membership",
                )}
              </View>
            )}
            {manager && !!invitationLoadError && (
              <Text style={{ color: theme.danger }}>{invitationLoadError}</Text>
            )}
            {manager && page === "invitations" && (
              <View style={card}>
                <Text style={heading}>Outstanding Invitations</Text>
                {!outstanding.length && (
                  <Text style={{ color: theme.secondaryText }}>
                    No invitations found.
                  </Text>
                )}
                {outstanding.map((i) => (
                  <View
                    key={i.invitation_id}
                    style={{
                      gap: 8,
                      borderTopWidth: 1,
                      borderColor: theme.border,
                      paddingTop: 12,
                    }}
                  >
                    <Text style={{ color: theme.text, fontWeight: "600" }}>
                      {i.player_name || "Join team"} · {i.status}
                    </Text>
                    <Text style={{ color: theme.secondaryText }}>
                      {i.recipient_email} · {i.relationship}
                    </Text>
                    <Text style={{ color: theme.secondaryText }}>
                      Expires:{" "}
                      {new Date(i.expires_at).toLocaleDateString("en-GB")}
                    </Text>
                    {!!i.registration_request_status && (
                      <Text style={{ color: theme.secondaryText }}>
                        Registration: {i.registration_request_status}
                      </Text>
                    )}
                    {(i.status === "pending" || i.status === "expired") && (
                      <ActionButton
                        label="Resend Invitation"
                        variant="neutral"
                        disabled={busy}
                        onPress={() =>
                          setInvitationConfirm({
                            id: i.invitation_id,
                            type: i.invitation_type,
                            action: "resend",
                          })
                        }
                      />
                    )}
                    {i.status === "pending" && (
                      <ActionButton
                        label="Cancel Invitation"
                        variant="danger"
                        disabled={busy}
                        onPress={() =>
                          setInvitationConfirm({
                            id: i.invitation_id,
                            type: i.invitation_type,
                            action: "cancel",
                          })
                        }
                      />
                    )}
                  </View>
                ))}
              </View>
            )}
            {manager && page === "incoming" && (
              <View style={card}>
                <Text style={heading}>
                  Incoming registrations (
                  {incoming.filter((i) => i.status === "pending").length}{" "}
                  pending)
                </Text>
                {!incoming.length && (
                  <Text style={{ color: theme.secondaryText }}>
                    No registration requests.
                  </Text>
                )}
                {incoming.map((i) => (
                  <Pressable
                    key={i.request_id}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => setRegistrationId(i.request_id)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      borderTopWidth: 1,
                      borderColor: theme.border,
                      paddingVertical: 14,
                    }}
                  >
                    <Text
                      style={{ color: theme.text, fontWeight: "600", flex: 1 }}
                    >
                      {i.first_name} {i.last_name}
                    </Text>
                    <Text style={{ color: theme.secondaryText }}>
                      {i.status} ›
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            {form && (
              <FormModal
                visible={loaded === loadScope}
                busy={busy}
                onCancel={() => {
                  setForm(null);
                  setError("");
                }}
                title={
                  form === "new"
                    ? "Register New Player"
                    : form === "existing"
                      ? "Add Existing Player"
                      : `Edit ${editing?.first_name ?? ""} ${editing?.last_name ?? ""}`
                }
              >
                {form === "new" && (
                  <>
                    {field(
                      "First name",
                      first,
                      (v) => setFirst(capitalisePlayerName(v)),
                      "First name",
                      100,
                    )}
                    {field(
                      "Last name",
                      last,
                      (v) => setLast(capitalisePlayerName(v)),
                      "Last name",
                      100,
                    )}
                    {field(
                      "Date of birth (optional)",
                      dob,
                      (v) => {
                        setDob(formatBirthDate(v));
                        setBirthYearChoice("");
                      },
                      "DD/MM/YYYY",
                      10,
                    )}
                    <Text style={{ color: theme.secondaryText }}>
                      Leave blank if unknown. Required before permanent PBA verification.
                    </Text>
                    {birthOptions.length === 1 && (
                      <Text style={{ color: theme.secondaryText }}>
                        Date of birth:{" "}
                        {birthOptions[0].split("-").reverse().join("/")}
                      </Text>
                    )}
                    {birthOptions.length > 1 && (
                      <View>
                        <Text style={{ color: theme.text }}>
                          Select full birth year
                        </Text>
                        {birthOptions.map((iso) => (
                          <ActionButton
                            key={iso}
                            label={
                              iso.slice(0, 4) +
                              (birthYearChoice === iso ? " ✓" : "")
                            }
                            variant={
                              birthYearChoice === iso ? "primary" : "neutral"
                            }
                            disabled={busy}
                            onPress={() => setBirthYearChoice(iso)}
                          />
                        ))}
                      </View>
                    )}
                  </>
                )}
                {form === "existing" ? (
                  field(
                    "Registration number",
                    code,
                    (v) => setCode(v.toUpperCase()),
                    "7K4M9X2R",
                    8,
                  )
                ) : (
                  <>
                    {field(
                      "Shirt number (optional)",
                      shirt,
                      setShirt,
                      "Number",
                      3,
                    )}
                    <Text style={{ color: theme.text, fontWeight: "600" }}>
                      Primary position (optional)
                    </Text>
                    {editing?.position && !PRIMARY_POSITIONS[editing.position] && !POSITIONS[editing.position] && (
                      <Text style={{ color: theme.secondaryText }}>
                        Previous position: {editing.position}. Select a new
                        position if required.
                      </Text>
                    )}
                    <ActionButton
                      label={
                        (position ? primaryPositionLabel(position) : "Not assigned") +
                        " ▾"
                      }
                      variant="neutral"
                      disabled={busy}
                      onPress={() =>
                        setPositionMenu((m) =>
                          m === "primary" ? null : "primary",
                        )
                      }
                    />
                    {positionMenu === "primary" && (
                      <View style={{ gap: 5 }}>
                        {["", ...Object.keys(PRIMARY_POSITIONS)].map((p) => (
                          <ActionButton
                            key={p || "none"}
                            label={
                              (p ? primaryPositionLabel(p) : "Not assigned") +
                              (position === p ? " ✓" : "")
                            }
                            variant={position === p ? "primary" : "neutral"}
                            disabled={busy}
                            onPress={() => {
                              setPosition(p);
                              setLegacyUnresolved(false);
                              setAdditional((old) =>
                                old.filter((x) => x !== p),
                              );
                              setPositionMenu(null);
                            }}
                          />
                        ))}
                      </View>
                    )}
                    <Text style={{ color: theme.text, fontWeight: "600" }}>
                      Additional positions (optional)
                    </Text>
                    <Text style={{ color: theme.secondaryText }}>
                      {additional.length
                        ? additional.map(positionLabel).join(", ")
                        : "None selected"}
                    </Text>
                    <ActionButton
                      label="Select additional positions ▾"
                      variant="neutral"
                      disabled={busy}
                      onPress={() =>
                        setPositionMenu((m) =>
                          m === "additional" ? null : "additional",
                        )
                      }
                    />
                    {positionMenu === "additional" && (
                      <View style={{ gap: 8 }}>
                        {Object.keys(POSITIONS)
                          .filter((p) => p !== position)
                          .map((p) => (
                            <Pressable
                              key={p}
                              accessibilityRole="checkbox"
                              accessibilityState={{
                                checked: additional.includes(p),
                                disabled: busy,
                              }}
                              disabled={busy}
                              onPress={() =>
                                setAdditional((old) =>
                                  old.includes(p)
                                    ? old.filter((x) => x !== p)
                                    : [...old, p],
                                )
                              }
                              style={[
                                styles.input,
                                { borderColor: theme.border },
                              ]}
                            >
                              <Text style={{ color: theme.text }}>
                                {additional.includes(p) ? "☑" : "☐"}{" "}
                                {positionLabel(p)}
                              </Text>
                            </Pressable>
                          ))}
                        <ActionButton
                          label="Done"
                          onPress={() => setPositionMenu(null)}
                          disabled={busy}
                        />
                      </View>
                    )}
                  </>
                )}
                {!!error && (
                  <Text
                    accessibilityRole="alert"
                    style={{ color: theme.danger }}
                  >
                    {error}
                  </Text>
                )}
                <ActionButton
                  label={
                    busy
                      ? "Saving..."
                      : form === "existing"
                        ? "Submit Request"
                        : "Save Player"
                  }
                  disabled={busy}
                  onPress={save}
                />
                <ActionButton
                  label="Cancel"
                  variant="neutral"
                  disabled={busy}
                  onPress={() => {
                    setForm(null);
                    setError("");
                  }}
                />
              </FormModal>
            )}
            {!form && !!error && (
              <Text accessibilityRole="alert" style={{ color: theme.danger }}>
                {error}
              </Text>
            )}
            {page === "active" && (
              <>
                <Text style={heading}>
                  Active squad (
                  {players.filter((p) => p.status === "active").length})
                </Text>
                {players.filter((p) => p.status === "active").map(playerCard)}
                {!players.some((p) => p.status === "active") && (
                  <Text style={{ color: theme.secondaryText }}>
                    No players registered yet.
                  </Text>
                )}
              </>
            )}
            {page === "membership" && (
              <View style={card}>
                <Text style={heading}>
                  Membership requests (
                  {requests.filter((r) => r.status === "pending").length}{" "}
                  pending)
                </Text>
                {requests.length === 0 && (
                  <Text style={{ color: theme.secondaryText }}>
                    No outgoing requests.
                  </Text>
                )}
                {requests.map((r) => (
                  <View key={r.request_id} style={{ gap: 5 }}>
                    <Text style={{ color: theme.text }}>
                      {r.registration_number} · {r.status}
                    </Text>
                    {r.status === "pending" && (
                      <ActionButton
                        label="Withdraw Request"
                        variant="danger"
                        disabled={busy}
                        onPress={() =>
                          setConfirm({
                            id: r.request_id,
                            kind: "withdraw",
                            name: r.registration_number,
                          })
                        }
                      />
                    )}
                  </View>
                ))}
              </View>
            )}
            {page === "archived" && (
              <>
                <Text style={heading}>
                  Archived Players (
                  {players.filter((p) => p.status === "archived").length})
                </Text>
                {players.filter((p) => p.status === "archived").map(playerCard)}
                {!players.some((p) => p.status === "archived") && (
                  <Text style={{ color: theme.secondaryText }}>
                    No archived players.
                  </Text>
                )}
              </>
            )}
          </Animated.View>
        </>
      ) : (
        <Text accessibilityRole="alert" style={{ color: theme.danger }}>
          {error || "Unable to access this team."}
        </Text>
      )}
      <ActionButton
        label="Refresh"
        variant="neutral"
        disabled={busy || loading}
        onPress={() => setReload((x) => x + 1)}
      />
      <ActionButton
        label="Return to Team Dashboard"
        variant="neutral"
        disabled={busy}
        onPress={() =>
          router.replace({
            pathname: "/permanent-team-dashboard",
            params: { teamId },
          })
        }
      />
      {registrationId && manager && loaded === loadScope && (
        <RegistrationRequestModal
          teamId={teamId}
          requestId={registrationId}
          onClose={() => setRegistrationId(null)}
          onChanged={() => {
            setRegistrationId(null);
            setReload((v) => v + 1);
          }}
        />
      )}
      {selectedPlayer && (
        <FormModal
          visible={
            loaded === loadScope &&
            !form &&
            !invite &&
            !teamInvite &&
            !confirm &&
            !invitationConfirm
          }
          title={`${selectedPlayer.first_name} ${selectedPlayer.last_name}`}
          busy={busy}
          onCancel={() => setSelectedPlayer(null)}
        >
          {playerDetails(selectedPlayer)}
        </FormModal>
      )}
      <FormModal
        visible={(!!invite || teamInvite) && loaded === loadScope && manager}
        title={
          teamInvite
            ? "Invite Player to Join Team"
            : `Invite ${invite?.first_name ?? ""} ${invite?.last_name ?? ""}`
        }
        busy={busy}
        onCancel={() => {
          setInvite(null);
          setTeamInvite(false);
          setEmail("");
        }}
      >
        <Text style={{ color: theme.secondaryText }}>
          Development testing only. Emails are delivered to the configured test
          inbox. Use an approved test account.
        </Text>
        {field("Recipient email", email, setEmail, "Email address", 254)}
        {[
          "parent",
          "guardian",
          ...(teamInvite ||
          (invite &&
            invite.date_of_birth !== null &&
            invite.date_of_birth <=
              new Date(
                new Date().getFullYear() - 18,
                new Date().getMonth(),
                new Date().getDate(),
                12,
              )
                .toISOString()
                .slice(0, 10))
            ? ["self"]
            : []),
        ].map((r) => (
          <ActionButton
            key={r}
            label={
              (r === "self"
                ? "Adult player"
                : r === "parent"
                  ? "Parent"
                  : "Guardian") + (relationship === r ? " ✓" : "")
            }
            variant={relationship === r ? "primary" : "neutral"}
            disabled={busy}
            onPress={() => setRelationship(r)}
          />
        ))}
        {!!inviteError && (
          <Text accessibilityRole="alert" style={{ color: theme.danger }}>
            {inviteError}
          </Text>
        )}
        <ActionButton
          label={busy ? "Sending..." : "Send Invitation"}
          disabled={busy || !email.trim()}
          onPress={() => void generateInvitation()}
        />
        <ActionButton
          label="Cancel"
          variant="neutral"
          disabled={busy}
          onPress={() => {
            setInvite(null);
            setTeamInvite(false);
            setEmail("");
          }}
        />
      </FormModal>
      <ConfirmationModal
        visible={!!invitationConfirm && loaded === loadScope && manager}
        title={
          invitationConfirm?.action === "resend"
            ? "Resend invitation?"
            : invitationConfirm?.action === "approve"
              ? "Approve registration?"
              : invitationConfirm?.action === "reject"
                ? "Decline registration?"
                : "Cancel invitation?"
        }
        message={
          invitationConfirm?.action === "resend"
            ? "A replacement link will invalidate the previous link."
            : invitationConfirm?.action === "approve"
              ? "Add this player to the squad? New identities require separate independent verification."
              : invitationConfirm?.action === "reject"
                ? "Decline this registration request?"
                : "The recipient will no longer be able to use this invitation."
        }
        confirmLabel={
          invitationConfirm?.action === "resend"
            ? "Resend"
            : invitationConfirm?.action === "approve"
              ? "Approve"
              : invitationConfirm?.action === "reject"
                ? "Decline"
                : "Cancel Invitation"
        }
        destructive={
          invitationConfirm?.action === "cancel" ||
          invitationConfirm?.action === "reject"
        }
        busy={busy}
        onCancel={() => setInvitationConfirm(null)}
        onConfirm={() => void changeInvitation()}
      />
      <ConfirmationModal
        visible={!!confirm && loaded === loadScope}
        title={
          confirm?.kind === "remove"
              ? "Archive player?"
              : "Withdraw request?"
        }
        message={
          confirm?.kind === "remove"
              ? `Archive ${confirm.name} from this squad? Their permanent identity and history will be retained. Any eligible linked player, parent or guardian accounts will automatically be notified.`
              : `Withdraw the request for ${confirm?.name ?? ""}?`
        }
        confirmLabel={
          confirm?.kind === "remove"
              ? "Archive Player"
              : "Withdraw Request"
        }
        destructive
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          const c = confirm;
          void mutate(
            () =>
              c.kind === "remove"
                  ? supabase.rpc("remove_team_player", {
                      p_membership_id: c.id,
                    })
                  : supabase.rpc("withdraw_team_player_request", {
                      p_request_id: c.id,
                    }),
            c.kind === "remove"
                ? "Player archived."
                : "Request withdrawn.",
          );
        }}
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
  brand: { fontSize: 42, fontWeight: "900", textAlign: "center" },
  heading: { fontSize: 20, fontWeight: "bold" },
  card: { borderWidth: 1, borderRadius: 14, padding: 18, gap: 12 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16 },
});
