import RegistrationRequestModal from "../components/RegistrationRequestModal";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import ActionButton from "../components/ActionButton";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";

type Notice = {
  id: string;
  team_id: string | null;
  reference_id: string | null;
  notification_type: string;
  title: string;
  message: string;
  created_at: string;
  read_at: string | null;
  resolved_at: string | null;
};

function actionLabel(n: Notice): string | null {
  switch (n.notification_type) {
    case "player_registration_request":
      return n.team_id && n.reference_id ? "View Registration Request" : null;
    case "staff_request_received":
      return n.team_id ? "View Coaching Staff" : null;
    case "staff_request_approved":
      return "View My Teams";
    case "staff_request_rejected":
      return "View Joining Requests";
    default:
      return null;
  }
}

export default function NotificationCentre() {
  const { session, isLoading, isPasswordRecovery } = useAuth();

  if (isLoading) return <ActivityIndicator />;
  if (!session) return <Redirect href="/sign-in" />;
  if (isPasswordRecovery) return <Redirect href="/reset-password" />;

  return <Centre key={session.user.id} userId={session.user.id} />;
}

function Centre({ userId }: { userId: string }) {
  const router = useRouter();
  const { theme } = useAppTheme();

  const [rows, setRows] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [limit, setLimit] = useState(50);
  const [busy, setBusy] = useState(false);

  const lock = useRef(false);
  const [registration, setRegistration] = useState<Notice | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setLoading(true);
      setError("");

      async function load() {
        try {
          const { data, error } = await supabase
            .from("notifications")
            .select(
              "id, team_id, reference_id, notification_type, title, message, created_at, read_at, resolved_at",
            )
            .eq("recipient_user_id", userId)
            .order("created_at", { ascending: false })
            .limit(limit);

          if (error) throw error;

          if (active) setRows((data ?? []) as Notice[]);
        } catch (e) {
          if (active) {
            setError(
              e && typeof e === "object" && "message" in e
                ? String(e.message)
                : "Unable to load notifications.",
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
    }, [userId, reload, limit]),
  );

  function openNotice(n: Notice) {
    switch (n.notification_type) {
      case "player_registration_request":
        if (n.team_id && n.reference_id) setRegistration(n);
        break;

      case "staff_request_received":
        if (n.team_id) {
          router.push({
            pathname: "/permanent-coaching-staff",
            params: { teamId: n.team_id },
          });
        }
        break;

      case "staff_request_approved":
        router.push("/my-teams");
        break;

      case "staff_request_rejected":
        router.push("/join-permanent-team");
        break;
    }
  }

  async function mark(n?: Notice, open = false) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setError("");

    try {
      const result = n
        ? await supabase.rpc("mark_notification_read", {
            p_notification_id: n.id,
          })
        : await supabase.rpc("mark_all_notifications_read");

      if (result.error) throw result.error;

      setRows((old) =>
        old.map((r) =>
          !n || r.id === n.id
            ? { ...r, read_at: r.read_at ?? new Date().toISOString() }
            : r,
        ),
      );

      if (open && n) {
        openNotice(n);
      } else {
        setReload((x) => x + 1);
      }
    } catch (e) {
      setError(
        e && typeof e === "object" && "message" in e
          ? String(e.message)
          : "Unable to update notifications.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{
        width: "100%",
        maxWidth: 600,
        alignSelf: "center",
        padding: 24,
        gap: 14,
      }}
    >
      <Text
        style={{
          fontSize: 26,
          fontWeight: "bold",
          color: theme.text,
        }}
      >
        Notifications
      </Text>

      <ActionButton
        label={busy ? "Updating..." : "Mark all as read"}
        variant="neutral"
        disabled={busy}
        onPress={() => void mark()}
      />

      <ActionButton
        label="Refresh"
        variant="neutral"
        disabled={busy}
        onPress={() => setReload((x) => x + 1)}
      />

      {!!error && (
        <Text accessibilityRole="alert" style={{ color: theme.danger }}>
          {error}
        </Text>
      )}

      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : rows.length === 0 ? (
        <Text style={{ color: theme.secondaryText }}>
          No notifications to display.
        </Text>
      ) : (
        rows.map((n) => {
          const label = actionLabel(n);

          const requiresAction =
            n.notification_type === "staff_request_received" ||
            n.notification_type === "player_registration_request";

          return (
            <View
              key={n.id}
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderWidth: 1,
                borderRadius: 14,
                padding: 16,
                gap: 10,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                {!n.read_at && (
                  <View
                    accessibilityLabel="Unread notification"
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: theme.danger,
                    }}
                  />
                )}

                <Text
                  style={{
                    flex: 1,
                    fontSize: 18,
                    fontWeight: "bold",
                    color: theme.text,
                  }}
                >
                  {n.title}
                </Text>
              </View>

              <Text style={{ color: theme.text }}>{n.message}</Text>

              <Text style={{ color: theme.secondaryText }}>
                {new Date(n.created_at).toLocaleString("en-GB", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}
              </Text>

              {requiresAction && (
                <Text
                  style={{
                    color: n.resolved_at ? theme.secondaryText : theme.danger,
                  }}
                >
                  {n.resolved_at ? "Resolved" : "Action required"}
                </Text>
              )}

              {!n.read_at && (
                <ActionButton
                  label="Mark as read"
                  variant="neutral"
                  disabled={busy}
                  onPress={() => void mark(n)}
                />
              )}

              {!!label && (
                <ActionButton
                  label={label}
                  variant="primary"
                  disabled={busy}
                  onPress={() => void mark(n, true)}
                />
              )}
            </View>
          );
        })
      )}

      {rows.length === limit && (
        <ActionButton
          label="Load more"
          variant="neutral"
          onPress={() => setLimit((x) => x + 50)}
        />
      )}
      {registration?.team_id && registration.reference_id && (
        <RegistrationRequestModal teamId={registration.team_id} requestId={registration.reference_id}
          onClose={() => setRegistration(null)} onChanged={() => {setRegistration(null);setReload(v=>v+1);}} />
      )}
    </ScrollView>
  );
}
