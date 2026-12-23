import { useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  MIN_PASSWORD_LENGTH,
  useAuth,
} from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";

type Props = {
  mode: "register" | "sign-in";
  onSignedIn?: () => void;
};

export default function AuthScreen({ mode, onSignedIn }: Props) {
  const router = useRouter();
  const { theme } = useAppTheme();

  const {
    register,
    signIn,
    resendVerification,
    session,
    isLoading,
  } = useAuth();

  const isRegister = mode === "register";

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [awaitingConfirmation, setAwaitingConfirmation] =
    useState(false);

  const inputStyle = [
    styles.input,
    {
      color: theme.text,
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
  ];

  function getErrorMessage(value: unknown) {
    return value instanceof Error
      ? value.message
      : "Something went wrong. Please try again.";
  }

  async function submit() {
    if (busy) return;

    setError("");
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    if (isRegister) {
      if (!firstName.trim() || !lastName.trim()) {
        setError("Please enter your first and last names.");
        return;
      }

      if (password.length < MIN_PASSWORD_LENGTH) {
        setError(
          "Your password must contain at least 10 characters."
        );
        return;
      }

      if (password !== confirmPassword) {
        setError("Your passwords do not match.");
        return;
      }
    }

    setBusy(true);

    try {
      if (isRegister) {
        const result = await register({
          firstName,
          lastName,
          email: cleanEmail,
          password,
        });

        setPassword("");
        setConfirmPassword("");

        if (result.requiresEmailConfirmation) {
          setAwaitingConfirmation(true);
          setMessage(
            "Check your email for a confirmation link. " +
            "Confirm your email, then return to PBA and sign in."
          );
        } else {
          (onSignedIn ? onSignedIn() : router.replace("/my-account"));
        }
      } else {
        await signIn(cleanEmail, password);
        setPassword("");
        (onSignedIn ? onSignedIn() : router.replace("/my-account"));
      }
    } catch (value) {
      setError(getErrorMessage(value));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await resendVerification(email);
      setMessage(
        "Confirmation email requested. Please check your inbox."
      );
    } catch (value) {
      setError(getErrorMessage(value));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{
        flex: 1,
        backgroundColor: theme.background,
      }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
      >
        <Text style={[styles.brand, { color: theme.primary }]}>
          PBA
        </Text>

        <Text style={[styles.tagline, { color: theme.text }]}>
          Play. Believe. Achieve.
        </Text>

        <Text style={[styles.heading, { color: theme.text }]}>
          {awaitingConfirmation
            ? "Confirm your email"
            : isRegister
              ? "Create your account"
              : "Welcome back"}
        </Text>

        {isLoading ? (
          <ActivityIndicator color={theme.primary} />
        ) : session ? (
          <Pressable
            style={[
              styles.button,
              { backgroundColor: theme.primary },
            ]}
            onPress={() => (onSignedIn ? onSignedIn() : router.replace("/my-account"))}
          >
            <Text style={styles.buttonText}>
              {onSignedIn ? "Continue invitation" : "Continue to my account"}
            </Text>
          </Pressable>
        ) : awaitingConfirmation ? (
          <>
            <Text style={{ color: theme.text }}>
              Email address: {email}
            </Text>

            <Pressable
              disabled={busy}
              onPress={resend}
              style={styles.linkButton}
            >
              <Text style={{ color: theme.primary }}>
                Resend confirmation email
              </Text>
            </Pressable>

            <Pressable
              disabled={busy}
              style={[
                styles.button,
                { backgroundColor: theme.primary },
              ]}
              onPress={() => router.replace("/sign-in")}
            >
              <Text style={styles.buttonText}>
                Continue to sign in
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            {isRegister && (
              <>
                <Text style={{ color: theme.text }}>
                  First name
                </Text>
                <TextInput
                  style={inputStyle}
                  value={firstName}
                  onChangeText={setFirstName}
                  onBlur={() =>
                    setFirstName((value) =>
                      value.charAt(0).toUpperCase() + value.slice(1)
                    )
                  }
                  autoCapitalize="words"
                  autoComplete="given-name"
                  maxLength={100}
                  editable={!busy}
                  accessibilityLabel="First name"
                />

                <Text style={{ color: theme.text }}>
                  Last name
                </Text>
                <TextInput
                  style={inputStyle}
                  value={lastName}
                  onChangeText={setLastName}
                  onBlur={() =>
                    setLastName((value) =>
                      value.charAt(0).toUpperCase() + value.slice(1)
                    )
                  }
                  autoCapitalize="words"
                  autoComplete="family-name"
                  maxLength={100}
                  editable={!busy}
                  accessibilityLabel="Last name"
                />
              </>
            )}

            <Text style={{ color: theme.text }}>
              Email address
            </Text>
            <TextInput
              style={inputStyle}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              editable={!busy}
              accessibilityLabel="Email address"
            />

            <Text style={{ color: theme.text }}>
              Password
            </Text>
            <TextInput
              style={inputStyle}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={
                isRegister ? "new-password" : "current-password"
              }
              editable={!busy}
              accessibilityLabel="Password"
            />

            {isRegister && (
              <>
                <Text style={{ color: theme.text }}>
                  Minimum {MIN_PASSWORD_LENGTH} characters
                </Text>

                <Text style={{ color: theme.text }}>
                  Confirm password
                </Text>
                <TextInput
                  style={inputStyle}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  editable={!busy}
                  accessibilityLabel="Confirm password"
                />
              </>
            )}

            {!isRegister && (
              <Pressable
                disabled={busy}
                onPress={() => router.push("/forgot-password")}
                style={styles.linkButton}
              >
                <Text style={{ color: theme.primary }}>
                  Forgot password?
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => setShowPassword(!showPassword)}
              style={styles.linkButton}
            >
              <Text style={{ color: theme.primary }}>
                {showPassword ? "Hide password" : "Show password"}
              </Text>
            </Pressable>

            <Pressable
              disabled={busy}
              onPress={submit}
              style={[
                styles.button,
                {
                  backgroundColor: theme.primary,
                  opacity: busy ? 0.6 : 1,
                },
              ]}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>
                  {isRegister ? "Create account" : "Sign in"}
                </Text>
              )}
            </Pressable>

            <Pressable
              disabled={busy}
              style={styles.linkButton}
              onPress={() =>
                router.replace(
                  isRegister ? "/sign-in" : "/register"
                )
              }
            >
              <Text
                style={{
                  color: theme.primary,
                  textAlign: "center",
                }}
              >
                {isRegister
                  ? "Already registered? Sign in"
                  : "New to PBA? Register"}
              </Text>
            </Pressable>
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

        {!!message && (
          <View
            style={[
              styles.notice,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={{ color: theme.text }}>
              {message}
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
    padding: 24,
    paddingBottom: 48,
    gap: 12,
  },
  brand: {
    fontSize: 42,
    fontWeight: "900",
    textAlign: "center",
  },
  tagline: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 16,
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
    marginBottom: 12,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  button: {
    minHeight: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
    marginTop: 8,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  linkButton: {
    paddingVertical: 10,
  },
  notice: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 16,
  },
});
