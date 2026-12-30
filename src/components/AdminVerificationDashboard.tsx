import AdminVerificationApplications from "./AdminVerificationApplications";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

type DashboardSummary = {
  pending_applications: number;
  documents_received: number;
  awaiting_screening: number;
  screened_documents: number;
  independent_review_required: number;
};

export default function AdminVerificationDashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const current = ++requestId.current;

    setLoading(true);
    setError("");
    setSummary(null);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "get_pba_verification_dashboard_summary"
      );

      if (current !== requestId.current) return;

      if (rpcError || !data) {
        throw new Error(
          rpcError?.message ?? "Unable to load verification dashboard."
        );
      }

      setSummary(data as DashboardSummary);
    } catch (err) {
      if (current !== requestId.current) return;

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load dashboard."
      );
    } finally {
      if (current === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();

    return () => {
      requestId.current++;
    };
  }, [load]);

  const metrics = summary
    ? [
        {
          label: "Pending applications",
          value: summary.pending_applications,
          colour: "#0066ff",
        },
        {
          label: "Documents received",
          value: summary.documents_received,
          colour: "#0066ff",
        },
        {
          label: "Awaiting screening",
          value: summary.awaiting_screening,
          colour: "#b45309",
        },
        {
          label: "Screened documents",
          value: summary.screened_documents,
          colour: "#15803d",
        },
      ]
    : [];

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Verification Dashboard</Text>

      <Text style={styles.subtitle}>
        Manage permanent PBA player verification.
      </Text>

      {loading && (
        <View style={styles.loading}>
          <ActivityIndicator color="#0066ff" />
          <Text style={styles.subtitle}>
            Loading verification dashboard...
          </Text>
        </View>
      )}

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {summary && (
        <>
          <View style={styles.metrics}>
            {metrics.map((metric) => (
              <View key={metric.label} style={styles.metric}>
                <Text
                  style={[
                    styles.metricValue,
                    { color: metric.colour },
                  ]}
                >
                  {metric.value}
                </Text>

                <Text style={styles.metricLabel}>
                  {metric.label}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Verification applications
            </Text>

            <Text style={styles.subtitle}>
              {summary.pending_applications} pending applications
            </Text>

            {summary.independent_review_required > 0 && (
              <View style={styles.warning}>
                <Text style={styles.warningTitle}>
                  Independent reviewer required
                </Text>

                <Text style={styles.warningText}>
                  {summary.independent_review_required} applications
                  cannot be reviewed by this administrator because
                  independence requirements are not satisfied.
                </Text>

                <Text style={styles.warningText}>
                  Confidential application details remain restricted.
                </Text>
              </View>
            )}

            {summary.pending_applications === 0 && (
              <Text style={styles.subtitle}>
                There are no pending applications.
              </Text>
            )}

            {summary.pending_applications >
              summary.independent_review_required && (
              <AdminVerificationApplications
                pendingCount={summary.pending_applications}
              />
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Document screening
            </Text>

            <Text style={styles.subtitle}>
              {summary.awaiting_screening} documents awaiting
              security screening.
            </Text>

            <Text style={styles.subtitle}>
              Quarantined documents cannot be opened or approved.
            </Text>
          </View>

          <View style={styles.development}>
            <Text style={styles.developmentTitle}>
              Development environment
            </Text>

            <Text style={styles.subtitle}>
              Fictional documents only. Verification decisions
              and document viewing are currently disabled.
            </Text>
          </View>
        </>
      )}

      <Pressable
        accessibilityRole="button"
        disabled={loading}
        onPress={() => void load()}
        style={[
          styles.refresh,
          loading && { opacity: 0.5 },
        ]}
      >
        <Text style={styles.refreshText}>
          Refresh dashboard
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: 16,
    paddingVertical: 12,
  },
  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#111827",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    lineHeight: 21,
  },
  loading: {
    padding: 20,
    alignItems: "center",
    gap: 12,
  },
  metrics: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metric: {
    flexBasis: "46%",
    flexGrow: 1,
    backgroundColor: "#f8fafc",
    borderColor: "#e2e8f0",
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  metricValue: {
    fontSize: 32,
    fontWeight: "800",
  },
  metricLabel: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "600",
  },
  section: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  warning: {
    backgroundColor: "#fff7ed",
    borderRadius: 10,
    padding: 14,
    gap: 8,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#9a3412",
  },
  warningText: {
    color: "#9a3412",
    fontSize: 13,
    lineHeight: 20,
  },
  development: {
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
    padding: 14,
    gap: 8,
  },
  developmentTitle: {
    fontWeight: "700",
    color: "#334155",
  },
  errorCard: {
    backgroundColor: "#fef2f2",
    padding: 14,
    borderRadius: 10,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 14,
  },
  refresh: {
    backgroundColor: "#0066ff",
    borderRadius: 10,
    padding: 14,
  },
  refreshText: {
    color: "#ffffff",
    fontWeight: "700",
    textAlign: "center",
  },
});
