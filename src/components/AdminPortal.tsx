import AdminPermanentPlayers from "./AdminPermanentPlayers";
import AdminVerificationDashboard from "./AdminVerificationDashboard";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { useAppTheme } from "../hooks/useAppTheme";
import ActionButton from "./ActionButton";
import { SvgXml } from "react-native-svg";

type Stage = "loading" | "setup" | "challenge" | "ready" | "error";

export default function AdminPortal() {
  const { theme } = useAppTheme();
  const { user, signOut } = useAuth();

  const [section, setSection] = useState<"verification" | "players">("verification");
  const [stage, setStage] = useState<Stage>("loading");
  const [factorId, setFactorId] = useState("");
  const [secret, setSecret] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [showManualKey, setShowManualKey] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  async function initialise() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setSecret("");
    setQrCode("");
    setShowManualKey(false);
    setCode("");
    setStage("loading");

    try {
      const role = await supabase.rpc("is_pba_identity_reviewer");
      if (role.error || role.data !== true) {
        throw new Error("Administrator access is unavailable.");
      }

      const assurance =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (assurance.error) throw assurance.error;

      if (assurance.data.currentLevel === "aal2") {
        setStage("ready");
        return;
      }

      const factors = await supabase.auth.mfa.listFactors();
      if (factors.error) throw factors.error;

      const verified = factors.data.totp.find(
        factor => factor.status === "verified"
      );

      if (verified) {
        setFactorId(verified.id);
        setStage("challenge");
      } else {
        setStage("setup");
      }
    } catch {
      setError("Unable to initialise administrator authentication.");
      setStage("error");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => { void initialise(); }, 0);
    return () => clearTimeout(timer);
  }, [user?.id]);

  async function enrol() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");

    try {
      const factors = await supabase.auth.mfa.listFactors();
      if (factors.error) throw factors.error;

      if (factors.data.totp.some(f => f.status === "verified")) {
        throw new Error("An authenticator is already registered.");
      }

      for (const factor of factors.data.all) {
        if (
          factor.factor_type === "totp" &&
          factor.status === "unverified"
        ) {
          const removed = await supabase.auth.mfa.unenroll({
            factorId: factor.id,
          });
          if (removed.error) throw removed.error;
        }
      }

      const result = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "PBA Administrator",
      });

      if (result.error) throw result.error;

      setFactorId(result.data.id);
      setSecret(result.data.totp.secret);
      const rawQr = result.data.totp.qr_code;
      const svg = rawQr.startsWith("data:")
        ? decodeURIComponent(rawQr.slice(rawQr.indexOf(",") + 1))
        : rawQr;

      setQrCode(svg);
      setShowManualKey(false);
      setStage("challenge");
    } catch {
      setError("Unable to set up the authenticator. Please retry.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function verify() {
    if (lock.current || !factorId || !/^\d{6}$/.test(code)) return;
    lock.current = true;
    setBusy(true);
    setError("");

    try {
      const result = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code,
      });

      if (result.error) throw result.error;

      const assurance =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (
        assurance.error ||
        assurance.data.currentLevel !== "aal2"
      ) {
        throw new Error("MFA verification incomplete.");
      }

      const role = await supabase.rpc("is_pba_identity_reviewer");
      if (role.error || role.data !== true) {
        throw new Error("Administrator access is unavailable.");
      }

      setSecret("");
    setQrCode("");
    setShowManualKey(false);
      setCode("");
      setStage("ready");
    } catch {
      setCode("");
      setError("Verification unsuccessful. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function logout() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setSecret("");
    setQrCode("");
    setShowManualKey(false);
    setCode("");

    try {
      await signOut();
    } catch {
      setError("Unable to sign out. Please retry.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={styles.container}
    >
      <Text style={[styles.brand, { color: theme.primary }]}>
        PBA
      </Text>

      <Text style={[styles.heading, { color: theme.text }]}>
        Administration Portal
      </Text>

      <Text style={{ color: theme.secondaryText }}>
        Restricted administrator access
      </Text>

      <View style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}>
        {stage === "loading" && (
          <ActivityIndicator color={theme.primary} />
        )}

        {stage === "setup" && (
          <>
            <Text style={[styles.title, { color: theme.text }]}>
              Set up your authenticator
            </Text>
            <Text style={{ color: theme.text }}>
              Open an authenticator app on your phone.
              Generate a QR code to register PBA.
            </Text>
            <ActionButton
              label="Generate QR code"
              disabled={busy}
              onPress={enrol}
            />
          </>
        )}

        {stage === "challenge" && (
          <>
            {!!secret && (
              <>
                <Text style={[styles.title, { color: theme.text }]}>
                  Scan your QR code
                </Text>

                <Text style={{ color: theme.text }}>
                  Open your authenticator app, add a new account
                  and scan the QR code below.
                </Text>

                {!!qrCode && (
                  <View style={{
                    backgroundColor: "#FFFFFF",
                    padding: 16,
                    borderRadius: 12,
                    alignSelf: "center",
                  }}>
                    <SvgXml
                      xml={qrCode}
                      width={240}
                      height={240}
                    />
                  </View>
                )}

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowManualKey(value => !value)}
                >
                  <Text style={{
                    color: theme.primary,
                    textAlign: "center",
                    textDecorationLine: "underline",
                  }}>
                    {showManualKey
                      ? "Hide manual setup key"
                      : "Can't scan? Enter setup key manually"}
                  </Text>
                </Pressable>

                {showManualKey && (
                  <Text selectable style={[
                    styles.secret,
                    { color: theme.text },
                  ]}>
                    {secret}
                  </Text>
                )}

                <Text style={{ color: theme.danger }}>
                  Keep your QR code and setup key private.
                </Text>
              </>
            )}

            <Text style={[styles.title, { color: theme.text }]}>
              Authenticator verification
            </Text>

            <Text style={{ color: theme.text }}>
              Enter the current six-digit code from your
              authenticator app.
            </Text>

            <TextInput
              value={code}
              onChangeText={value =>
                setCode(value.replace(/\D/g, "").slice(0, 6))
              }
              keyboardType="number-pad"
              maxLength={6}
              editable={!busy}
              placeholder="000000"
              placeholderTextColor={theme.secondaryText}
              accessibilityLabel="Six-digit authenticator code"
              autoCorrect={false}
              style={[
                styles.input,
                {
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
            />

            <ActionButton
              label={busy ? "Verifying..." : "Verify and continue"}
              disabled={busy || code.length !== 6}
              onPress={verify}
            />
          </>
        )}

        {stage === "ready" && (
          <>
            <ActionButton label={section === "verification" ? "Manage Permanent Players" : "Verification Dashboard"} onPress={() => setSection(value => value === "verification" ? "players" : "verification")} />
            {section === "verification" ? <AdminVerificationDashboard /> : <AdminPermanentPlayers />}
          </>
        )}

        {false && stage === "ready" && (
          <>
            <Text style={[styles.title, { color: theme.text }]}>
              Secure access confirmed
            </Text>
            <Text style={{ color: theme.text }}>
              Your administrator authentication is complete.
            </Text>
            <Text style={{ color: theme.secondaryText }}>
              Player verification and document review will
              be connected in the next development stages.
            </Text>
          </>
        )}

        {stage === "error" && (
          <ActionButton
            label="Retry"
            disabled={busy}
            onPress={initialise}
          />
        )}

        {!!error && (
          <Text accessibilityRole="alert"
            style={{ color: theme.danger }}>
            {error}
          </Text>
        )}
      </View>

      <ActionButton
        label="Sign out"
        variant="neutral"
        disabled={busy}
        onPress={logout}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    padding: 24,
    paddingTop: 64,
    paddingBottom: 48,
    gap: 18,
  },
  brand: {
    fontSize: 46,
    fontWeight: "900",
    textAlign: "center",
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
    textAlign: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 20,
    gap: 16,
  },
  secret: {
    fontSize: 18,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 28,
    letterSpacing: 8,
    textAlign: "center",
  },
});
