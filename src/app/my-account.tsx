import { useState } from "react";
import { Redirect, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";

export default function MyAccountScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();

  const {
    session,
    user,
    profile,
    isLoading,
    isProfileLoading,
    profileError,
    refreshProfile,
    signOut,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSignOut() {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await signOut();
      router.replace("/");
    } catch {
      setError("Unable to sign out. Please try again.");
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

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{
        width: "100%",
        maxWidth: 500,
        alignSelf: "center",
        padding: 24,
        gap: 16,
      }}
    >
      <Text
        style={{
          fontSize: 32,
          fontWeight: "bold",
          color: theme.primary,
        }}
      >
        PBA
      </Text>

      <Text
        style={{
          fontSize: 26,
          fontWeight: "bold",
          color: theme.text,
        }}
      >
        {profile
          ? "Welcome, " + profile.first_name
          : "My account"}
      </Text>

      {isProfileLoading ? (
        <ActivityIndicator color={theme.primary} />
      ) : profile ? (
        <Text style={{ color: theme.text, fontSize: 18 }}>
          {profile.first_name} {profile.last_name}
        </Text>
      ) : (
        <>
          <Text style={{ color: theme.danger }}>
            {profileError || "Your profile is not available yet."}
          </Text>

          <Pressable onPress={refreshProfile}>
            <Text style={{ color: theme.primary }}>
              Retry loading profile
            </Text>
          </Pressable>
        </>
      )}

      <Text style={{ color: theme.text }}>
        {user?.email}
      </Text>

      <Text style={{ color: theme.text }}>
        Your PBA account is signed in.
      </Text>

      <Text style={{ color: theme.text }}>
        Team access and account roles are coming in the next
        development stage.
      </Text>

      <Pressable
        disabled={busy}
        onPress={handleSignOut}
        style={{
          backgroundColor: theme.primary,
          padding: 16,
          borderRadius: 10,
          alignItems: "center",
          opacity: busy ? 0.6 : 1,
        }}
      >
        <Text
          style={{
            color: "#FFFFFF",
            fontWeight: "bold",
          }}
        >
          {busy ? "Signing out..." : "Sign out"}
        </Text>
      </Pressable>

      {!!error && (
        <Text style={{ color: theme.danger }}>
          {error}
        </Text>
      )}
    </ScrollView>
  );
}
