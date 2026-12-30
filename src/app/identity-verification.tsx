import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, Redirect } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

type Application = {
  review_id: string;
  review_type: "player" | "team";
  player_id: string;
  relationship: string;
  submitted_at: string;
};

type Evidence = {
  evidence_id: string;
  review_id: string;
  document_type: string;
  status: string;
};

const labels: Record<string, string> = {
  birth_certificate: "Birth certificate",
  parent_guardian_photo_id: "Parent / guardian photo ID",
  adult_player_photo_id: "Adult player photo ID",
  parental_authority_evidence: "Parental authority evidence",
  additional_evidence: "Additional evidence",
};

const statusLabels: Record<string, string> = {
  pending_upload: "Upload incomplete",
  quarantined: "Awaiting security screening",
  available_for_review: "Awaiting administrator review",
  rejected: "Rejected",
  pending_deletion: "Pending deletion",
  deleted: "Deleted",
};

export default function IdentityVerificationScreen() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <ActivityIndicator style={{ flex: 1 }} />;
  }

  if (!user) {
    return <Redirect href="/sign-in" />;
  }

  return <EvidenceScreen key={user.id} />;
}

function EvidenceScreen() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [a, e] = await Promise.all([
        supabase.rpc("get_my_pba_identity_applications"),
        supabase.rpc("get_my_pba_identity_evidence"),
      ]);

      if (a.error || e.error) {
        throw new Error(
          a.error?.message ??
          e.error?.message ??
          "Unable to load applications."
        );
      }

      setApplications(a.data ?? []);
      setEvidence(e.data ?? []);
    } catch (err) {
      setApplications([]);
      setEvidence([]);
      setError(
        err instanceof Error ? err.message : "Unable to load applications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function upload(app: Application, documentType: string) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/jpeg", "image/png"],
        multiple: false,
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const asset = result.assets[0];

      if (asset.size && asset.size > 10 * 1024 * 1024) {
        throw new Error("The selected file exceeds 10 MB.");
      }

      const form = new FormData();

      form.append("review_id", app.review_id);
      form.append("review_type", app.review_type);
      form.append("document_type", documentType);

      if (Platform.OS === "web") {
        const file = asset.file;

        if (!file) {
          throw new Error("Unable to read the selected file.");
        }

        form.append("file", file, "evidence");
      } else {
        form.append("file", {
          uri: asset.uri,
          name: "evidence",
          type: asset.mimeType ?? "application/octet-stream",
        } as unknown as Blob);
      }

      const { data, error: uploadError } =
        await supabase.functions.invoke("identity-evidence", {
          body: form,
        });

      if (uploadError || data?.error) {
        let detail = data?.error ?? uploadError?.message;

        const response = (
          uploadError as { context?: Response } | null
        )?.context;

        if (response instanceof Response) {
          try {
            const body = await response.clone().json();
            detail = body.error ?? body.message ?? detail;
          } catch {
            // Retain the original error message.
          }
        }

        throw new Error(detail ?? "Document upload failed.");
      }

      if (data?.status !== "quarantined") {
        throw new Error("Upload confirmation was not received.");
      }

      setMessage("Document uploaded successfully.");
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Document upload failed."
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: "Identity Verification" }} />

      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.heading}>Identity Verification</Text>

        <Text style={styles.subtitle}>
          Submit supporting documents for your permanent PBA player registration.
        </Text>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Development testing only</Text>
          <Text style={styles.body}>
            Use fictional test documents. Do not upload real identity
            documents, birth certificates or personal photographs.
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {message ? <Text style={styles.success}>{message}</Text> : null}

        {loading ? (
          <ActivityIndicator />
        ) : applications.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>No pending applications</Text>
            <Text style={styles.body}>
              Your eligible verification applications will appear here.
            </Text>
          </View>
        ) : (
          applications.map((app, index) => {
            const types = app.relationship === "self"
              ? ["adult_player_photo_id", "additional_evidence"]
              : [
                  "birth_certificate",
                  "parent_guardian_photo_id",
                  "parental_authority_evidence",
                  "additional_evidence",
                ];

            const documents = evidence.filter(
              (item) => item.review_id === app.review_id
            );

            return (
              <View key={app.review_id} style={styles.card}>
                <Text style={styles.cardTitle}>
                  Verification application {index + 1}
                </Text>

                <Text style={styles.body}>
                  {app.relationship === "self"
                    ? "Adult player"
                    : "Parent / guardian"}
                </Text>

                <Text style={styles.body}>
                  Application reference: {app.review_id.slice(0, 8).toUpperCase()}
                </Text>

                {types.map((type) => (
                  <Pressable
                    key={type}
                    disabled={busy}
                    style={[styles.button, busy && styles.disabled]}
                    onPress={() => void upload(app, type)}
                  >
                    <Text style={styles.buttonText}>
                      Upload {labels[type]}
                    </Text>
                  </Pressable>
                ))}

                <Text style={styles.cardTitle}>Submitted documents</Text>

                {documents.length === 0 ? (
                  <Text style={styles.body}>No documents submitted.</Text>
                ) : (
                  documents.map((item) => (
                    <View key={item.evidence_id} style={styles.document}>
                      <Text style={styles.documentTitle}>
                        {labels[item.document_type] ?? item.document_type}
                      </Text>
                      <Text style={styles.body}>
                        {statusLabels[item.status] ?? item.status}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            );
          })
        )}

        {busy && <ActivityIndicator />}

        <Pressable
          disabled={busy || loading}
          style={styles.refresh}
          onPress={() => void load()}
        >
          <Text style={styles.refreshText}>Refresh applications</Text>
        </Pressable>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f3f4f6" },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  heading: { fontSize: 28, fontWeight: "800", color: "#111827" },
  subtitle: { fontSize: 15, color: "#4b5563", lineHeight: 22 },
  notice: {
    backgroundColor: "#fff7ed",
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  noticeTitle: { fontSize: 16, fontWeight: "700", color: "#9a3412" },
  body: { fontSize: 14, color: "#4b5563", lineHeight: 21 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 18,
    gap: 12,
  },
  cardTitle: { fontSize: 18, fontWeight: "700", color: "#111827" },
  button: {
    backgroundColor: "#0066ff",
    padding: 14,
    borderRadius: 10,
  },
  buttonText: { color: "#ffffff", fontWeight: "700", textAlign: "center" },
  disabled: { opacity: 0.5 },
  document: {
    backgroundColor: "#f3f4f6",
    padding: 12,
    borderRadius: 8,
    gap: 4,
  },
  documentTitle: { color: "#111827", fontWeight: "600" },
  error: { color: "#b91c1c", fontSize: 15 },
  success: { color: "#166534", fontSize: 15, fontWeight: "600" },
  refresh: { padding: 14 },
  refreshText: { color: "#0066ff", textAlign: "center", fontWeight: "700" },
});
