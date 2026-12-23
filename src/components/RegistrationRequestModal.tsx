import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";
import ActionButton from "./ActionButton";
import ConfirmationModal from "./ConfirmationModal";
import FormModal from "./FormModal";
import SigningCelebration from "./SigningCelebration";

type Request = {
  request_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  submitted_by_name: string;
  relationship: string;
  registration_type: string;
  status: string;
};
type Team = { name: string; age_group: string; season: string; primary_colour: string; secondary_colour: string };
type Props = {
  teamId: string;
  requestId: string;
  onClose: () => void;
  onChanged: () => void;
};
export default function RegistrationRequestModal(props: Props) {
  const { user, session, isPasswordRecovery } = useAuth();
  if (!user || !session || isPasswordRecovery) return null;
  return (
    <RequestDetails
      key={`${user.id}:${props.teamId}:${props.requestId}`}
      {...props}
    />
  );
}
function RequestDetails({ teamId, requestId, onClose, onChanged }: Props) {
  const { theme } = useAppTheme();
  const [request, setRequest] = useState<Request | null>(null);
  const [team, setTeam] = useState<Team | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [decision, setDecision] = useState<boolean | null>(null);
  const [signed, setSigned] = useState(false);
  const lock = useRef(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    let current = true;
    async function load() {
      try {
        const [r, t] = await Promise.all([
          supabase.rpc("get_team_invitation_registration_requests", {
            p_team_id: teamId,
          }),
          supabase
            .from("teams")
            .select("name,age_group,season,primary_colour,secondary_colour")
            .eq("id", teamId)
            .eq("status", "active")
            .single(),
        ]);
        if (r.error || t.error)
          throw new Error("Unable to access this registration request.");
        const match = ((r.data ?? []) as Request[]).find(
          (i) => i.request_id === requestId,
        );
        if (!match || !t.data)
          throw new Error("Registration request unavailable.");
        if (current) {
          setRequest(match);
          setTeam(t.data as Team);
        }
      } catch (e) {
        if (current)
          setError(e instanceof Error ? e.message : "Unable to load request.");
      } finally {
        if (current) setLoading(false);
      }
    }
    void load();
    return () => {
      current = false;
      active.current = false;
    };
  }, [teamId, requestId]);
  async function submit() {
    if (lock.current || decision === null || request?.status !== "pending")
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await supabase.rpc("review_team_invitation_registration", {
        p_request_id: requestId,
        p_approve: decision,
      });
      if (result.error) throw result.error;
      if (active.current) {
        if (decision && team) { setSigned(true); setDecision(null); }
        else onChanged();
      }
    } catch (e) {
      if (active.current) {
        setError(
          e && typeof e === "object" && "message" in e
            ? String(e.message)
            : "Unable to update request.",
        );
        setDecision(null);
      }
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  if (signed && request && team) return <SigningCelebration
    name={`${request.first_name} ${request.last_name}`}
    team={team.name}
    ageGroup={team.age_group}
    season={team.season}
    primary={team.primary_colour}
    secondary={team.secondary_colour}
    onClose={onChanged}
  />;
  const detail = (label: string, value: string) => (
    <View style={{ gap: 3 }}>
      <Text style={{ color: theme.secondaryText }}>{label}</Text>
      <Text style={{ color: theme.text, fontWeight: "600" }}>{value}</Text>
    </View>
  );
  return (
    <>
      <FormModal
        visible={decision === null}
        title="Player Registration Request"
        busy={busy}
        onCancel={onClose}
      >
        {loading && <ActivityIndicator color={theme.primary} />}
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: theme.danger }}>
            {error}
          </Text>
        )}
        {request && team && (
          <>
            <Text
              style={{ color: theme.text, fontSize: 22, fontWeight: "bold" }}
            >
              {request.first_name} {request.last_name}
            </Text>
            {detail(
              "Status",
              request.status === "pending"
                ? "Awaiting approval"
                : request.status,
            )}
            {detail(
              "Date of birth",
              request.date_of_birth
                ? request.date_of_birth
                    .slice(0, 10)
                    .split("-")
                    .reverse()
                    .join("/")
                : "Not available",
            )}
            {detail("Team", `${team.name} ${team.age_group}`)}
            {detail("Season", team.season)}
            {detail("Requested by", request.submitted_by_name)}
            {detail(
              "Relationship",
              request.relationship === "self"
                ? "Adult player"
                : request.relationship.charAt(0).toUpperCase() +
                    request.relationship.slice(1),
            )}
            {detail(
              "Registration type",
              request.registration_type === "new"
                ? "New player"
                : "Existing player",
            )}
            {request.status === "pending" && (
              <>
                {request.registration_type === "new" && (
                  <Text style={{ color: theme.secondaryText }}>
                    Permanent player identity verification is required following
                    approval.
                  </Text>
                )}
                <ActionButton
                  label="Approve Registration"
                  variant="success"
                  disabled={busy}
                  onPress={() => setDecision(true)}
                />
                <ActionButton
                  label="Decline Registration"
                  variant="danger"
                  disabled={busy}
                  onPress={() => setDecision(false)}
                />
              </>
            )}
          </>
        )}
        <ActionButton
          label="Close"
          variant="neutral"
          disabled={busy}
          onPress={onClose}
        />
      </FormModal>
      <ConfirmationModal
        visible={decision !== null}
        title={decision ? "Approve registration?" : "Decline registration?"}
        message={
          decision
            ? "Add this player to the squad? New identities require separate independent verification."
            : "Decline this registration request?"
        }
        confirmLabel={decision ? "Approve" : "Decline"}
        destructive={decision === false}
        busy={busy}
        onCancel={() => setDecision(null)}
        onConfirm={() => void submit()}
      />
    </>
  );
}
