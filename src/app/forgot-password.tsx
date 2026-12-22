import { useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
} from "react-native";

import { supabase } from "../lib/supabase";
import { useAppTheme } from "../hooks/useAppTheme";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function requestReset() {
    if (busy) return;

    setError("");

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setBusy(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        {
          redirectTo: "http://localhost:8083/reset-password",
        }
      );

      if (error) throw error;

      setSent(true);
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Unable to request password recovery."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        width: "100%",
        maxWidth: 500,
        alignSelf: "center",
        padding: 24,
        gap: 16,
      }}
    >
      <Text style={{
        color: theme.primary,
        fontSize: 36,
        fontWeight: "bold",
      }}>
        PBA
      </Text>

      <Text style={{
        color: theme.text,
        fontSize: 26,
        fontWeight: "bold",
      }}>
        {sent ? "Check your email" : "Forgot your password?"}
      </Text>

      {sent ? (
        <Text style={{ color: theme.text }}>
          If an account exists for this email address,
          you will receive a password reset link.
          Open the link on your Mac.
        </Text>
      ) : (
        <>
          <Text style={{ color: theme.text }}>
            Enter your registered email address.
          </Text>

          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            accessibilityLabel="Email address"
            placeholder="Email address"
            placeholderTextColor={theme.secondaryText}
            editable={!busy}
            style={{
              color: theme.text,
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderWidth: 1,
              borderRadius: 10,
              padding: 14,
              minHeight: 48,
              fontSize: 16,
            }}
          />

          <Pressable
            disabled={busy}
            onPress={requestReset}
            style={{
              backgroundColor: theme.primary,
              padding: 16,
              borderRadius: 10,
              alignItems: "center",
              opacity: busy ? 0.6 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={{
                color: "#FFFFFF",
                fontWeight: "bold",
              }}>
                Send password reset link
              </Text>
            )}
          </Pressable>
        </>
      )}

      {!!error && (
        <Text style={{ color: theme.danger }}>
          {error}
        </Text>
      )}

      <Pressable
        disabled={busy}
        onPress={() => router.replace("/sign-in")}
      >
        <Text style={{
          color: theme.primary,
          textAlign: "center",
          padding: 12,
        }}>
          Return to sign in
        </Text>
      </Pressable>
    </ScrollView>
  );
}
