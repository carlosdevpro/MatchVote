import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
} from "react-native";

import {
  MIN_PASSWORD_LENGTH,
  useAuth,
} from "../context/AuthContext";

import { supabase } from "../lib/supabase";
import { useAppTheme } from "../hooks/useAppTheme";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { session, isLoading, signOut } = useAuth();

  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);

  useEffect(() => {
    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") {
          setRecoveryReady(true);
        }
      });

    return () => subscription.unsubscribe();
  }, []);

  async function updatePassword() {
    if (busy || !session || !recoveryReady) return;

    setError("");

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError("Your password must contain at least 10 characters.");
      return;
    }

    if (password !== confirmation) {
      setError("Your passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) throw error;

      setPassword("");
      setConfirmation("");
      setUpdated(true);
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Unable to update your password."
      );
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    setBusy(true);
    setError("");

    try {
      await signOut();
      router.replace("/sign-in");
    } catch {
      setError("Unable to sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const inputStyle = {
    color: theme.text,
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    minHeight: 48,
    fontSize: 16,
  };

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
        {updated ? "Password updated" : "Reset your password"}
      </Text>

      {isLoading ? (
        <ActivityIndicator color={theme.primary} />
      ) : updated ? (
        <>
          <Text style={{ color: theme.text }}>
            Your password has been successfully changed.
          </Text>

          <Pressable disabled={busy} onPress={finish}>
            <Text style={{ color: theme.primary, padding: 12 }}>
              Continue to sign in
            </Text>
          </Pressable>
        </>
      ) : !session || !recoveryReady ? (
        <>
          <Text style={{ color: theme.text }}>
            A valid password recovery link is required.
            If you have just opened your email link,
            please allow a moment for verification.
          </Text>

          <Pressable
            onPress={() => router.replace("/forgot-password")}
          >
            <Text style={{ color: theme.primary, padding: 12 }}>
              Request another reset link
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={{ color: theme.text }}>
            New password
          </Text>

          <TextInput
            style={inputStyle}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            editable={!busy}
            accessibilityLabel="New password"
          />

          <Text style={{ color: theme.text }}>
            Minimum 10 characters
          </Text>

          <Text style={{ color: theme.text }}>
            Confirm new password
          </Text>

          <TextInput
            style={inputStyle}
            value={confirmation}
            onChangeText={setConfirmation}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            editable={!busy}
            accessibilityLabel="Confirm new password"
          />

          <Pressable onPress={() => setVisible(!visible)}>
            <Text style={{ color: theme.primary }}>
              {visible ? "Hide password" : "Show password"}
            </Text>
          </Pressable>

          <Pressable
            disabled={busy}
            onPress={updatePassword}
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
                Update password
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
    </ScrollView>
  );
}
