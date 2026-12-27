import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";
import AdminPortal from "../components/AdminPortal";
import ActionButton from "../components/ActionButton";

export default function AdminPortalScreen() {
  const { user, isLoading, isPasswordRecovery, signOut } = useAuth();
  const { theme } = useAppTheme();
  const userId = user?.id ?? null;

  const [result, setResult] = useState<{
    id: string;
    status: "allowed" | "denied" | "error";
  } | null>(null);

  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setResult(null);

    if (!userId || isPasswordRecovery) return;

    async function check() {
      try {
        const { data, error } =
          await supabase.rpc("is_pba_administrator_account");

        if (!active || !userId) return;

        setResult({
          id: userId,
          status: error || typeof data !== "boolean"
            ? "error"
            : data ? "allowed" : "denied",
        });
      } catch {
        if (active && userId) {
          setResult({ id: userId, status: "error" });
        }
      }
    }

    void check();

    return () => {
      active = false;
    };
  }, [userId, retry, isPasswordRecovery]);

  if (!isLoading && !userId) {
    return <Redirect href="/sign-in" />;
  }

  if (isPasswordRecovery) {
    return <Redirect href="/reset-password" />;
  }

  const status = result?.id === userId
    ? result?.status
    : null;

  if (!isLoading && status === "denied") {
    return <Redirect href="/my-account" />;
  }

  if (!isLoading && status === "allowed") {
    return <AdminPortal key={userId} />;
  }

  return (
    <View style={{
      flex: 1,
      justifyContent: "center",
      padding: 24,
      gap: 16,
      backgroundColor: theme.background,
    }}>
      {status === "error" ? (
        <>
          <Text style={{ color: theme.text }}>
            Unable to confirm administrator permissions.
          </Text>
          <ActionButton
            label="Retry"
            onPress={() => setRetry(value => value + 1)}
          />
          <ActionButton
            label="Sign out"
            variant="neutral"
            onPress={() => {
              void signOut().catch(() => {
                setRetry(value => value + 1);
              });
            }}
          />
        </>
      ) : (
        <ActivityIndicator color={theme.primary} />
      )}
    </View>
  );
}
