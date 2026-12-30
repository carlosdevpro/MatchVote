import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

type Evidence = {
  evidence_id: string;
  document_type: string;
  status: string;
  uploaded_at: string | null;
};

type Application = {
  review_id: string;
  review_type: "player" | "team";
  player_id: string;
  first_name: string;
  last_name: string;
  relationship: string;
  submitted_at: string;
  documents: Evidence[];
};

type Filter =
  | "all"
  | "received"
  | "missing"
  | "screening"
  | "screened";

type Sort = "surname" | "first" | "oldest" | "newest";

const documentLabels: Record<string, string> = {
  birth_certificate: "Birth certificate",
  parent_guardian_photo_id: "Parent / guardian photo ID",
  adult_player_photo_id: "Adult player photo ID",
  parental_authority_evidence: "Parental authority evidence",
  additional_evidence: "Additional evidence",
};

const statusLabels: Record<string, string> = {
  quarantined: "Awaiting security screening",
  available_for_review: "Available for review",
  rejected: "Document rejected",
};

const relationshipLabels: Record<string, string> = {
  self: "Player",
  parent: "Parent",
  guardian: "Guardian",
};

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "received", label: "Documents received" },
  { value: "missing", label: "Outstanding documents" },
  { value: "screening", label: "Awaiting screening" },
  { value: "screened", label: "Screened documents" },
];

const sorts: { value: Sort; label: string }[] = [
  { value: "surname", label: "Surname A-Z" },
  { value: "first", label: "First name A-Z" },
  { value: "oldest", label: "Oldest first" },
  { value: "newest", label: "Newest first" },
];

function expectedDocuments(item: Application) {
  return item.relationship === "self"
    ? ["adult_player_photo_id"]
    : ["birth_certificate", "parent_guardian_photo_id"];
}

function missingDocuments(item: Application) {
  return expectedDocuments(item).filter(
    (type) =>
      !item.documents.some(
        (doc) =>
          doc.document_type === type &&
          doc.status !== "rejected"
      )
  );
}

function normalise(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function compareNames(a: string, b: string) {
  return a.localeCompare(b, "en-GB", {
    sensitivity: "base",
  });
}

export default function AdminVerificationApplications({
  pendingCount,
}: {
  pendingCount: number;
}) {
  const [visible, setVisible] = useState(false);
  const [items, setItems] = useState<Application[]>([]);
  const [selected, setSelected] = useState<Application | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("surname");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [preview, setPreview] = useState<{
    title: string;
    image: string;
    evidenceId: string;
  } | null>(null);

  const [assessment, setAssessment] = useState<
    "accepted" | "rejected" | null
  >(null);

  const [savedAssessments, setSavedAssessments] =
    useState<Record<string, "accepted" | "rejected">>({});

  const [assessing, setAssessing] = useState(false);
  const assessmentLock = useRef(false);

  const [previewLoading, setPreviewLoading] = useState(false);
  const [loadingDocument, setLoadingDocument] =
    useState<unknown>(null);
  const [previewError, setPreviewError] = useState("");
  const previewRequest = useRef(0);

  function closePreview() {
    previewRequest.current++;
    setAssessment(null);
    setAssessing(false);
    setPreview(null);
    setPreviewLoading(false);
    setPreviewError("");
  }

  useEffect(() => {
    return () => {
      previewRequest.current++;
    };
  }, []);

  async function viewDocument(doc: Evidence) {
    const current = ++previewRequest.current;

    setPreview(null);
    setPreviewError("");
    setPreviewLoading(true);

    try {
      const { data, error: invokeError } =
        await supabase.functions.invoke(
          "identity-evidence-preview",
          {
            body: {
              evidence_id: doc.evidence_id,
            },
          }
        );

      if (current !== previewRequest.current) return;

      if (invokeError || data?.error) {
        let message =
          data?.error ??
          invokeError?.message ??
          "Unable to preview document.";

        const response = (
          invokeError as { context?: Response } | null
        )?.context;

        if (response instanceof Response) {
          try {
            const body = await response.clone().json();
            message = body.error ?? message;
          } catch {
            // Retain original error.
          }
        }

        throw new Error(message);
      }

      if (
        data?.fictional !== true ||
        typeof data?.image !== "string" ||
        !data.image.startsWith("data:image/png;base64,")
      ) {
        throw new Error("Invalid test document response.");
      }

      if (current !== previewRequest.current) return;

      const saved =
        data.assessment === "accepted" ||
        data.assessment === "rejected"
          ? data.assessment as "accepted" | "rejected"
          : null;

      setAssessment(saved);

      setSavedAssessments((previous) => {
        const next = { ...previous };

        if (saved) {
          next[doc.evidence_id] = saved;
        } else {
          delete next[doc.evidence_id];
        }

        return next;
      });

      setPreview({
        title:
          documentLabels[doc.document_type] ??
          doc.document_type,
        image: data.image,
        evidenceId: doc.evidence_id,
      });
    } catch (err) {
      if (current !== previewRequest.current) return;

      setPreviewError(
        err instanceof Error
          ? err.message
          : "Unable to preview document."
      );
    } finally {
      if (current === previewRequest.current) {
        setPreviewLoading(false);
      }
    }
  }

  async function assessDocument(
    decision: "accepted" | "rejected"
  ) {
    if (!preview || assessmentLock.current || assessment) return;

    assessmentLock.current = true;
    const current = previewRequest.current;

    setAssessing(true);
    setPreviewError("");

    try {
      const { data, error } = await supabase.functions.invoke(
        "identity-evidence-preview",
        {
          body: {
            evidence_id: preview.evidenceId,
            action: decision,
          },
        }
      );

      if (current !== previewRequest.current) return;

      if (
        error ||
        data?.fictional !== true ||
        data?.assessment !== decision
      ) {
        throw new Error(
          error?.message ??
          data?.error ??
          "Unable to record document assessment."
        );
      }

      setAssessment(decision);

      setSavedAssessments((previous) => ({
        ...previous,
        [preview.evidenceId]: decision,
      }));
    } catch (err) {
      if (current !== previewRequest.current) return;

      setPreviewError(
        err instanceof Error
          ? err.message
          : "Unable to record assessment."
      );
    } finally {
      assessmentLock.current = false;

      if (current === previewRequest.current) {
        setAssessing(false);
      }
    }
  }

  const [directApproval, setDirectApproval] = useState(false);
  const [documentApproval, setDocumentApproval] = useState(false);
  const [approvalReason, setApprovalReason] = useState("");
  const [approvalChecks, setApprovalChecks] =
    useState([false, false, false]);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalError, setApprovalError] = useState("");
  const [issuedId, setIssuedId] = useState("");
  const approvalLock = useRef(false);

  function resetApproval() {
    setDocumentApproval(false);
    setDirectApproval(false);
    setApprovalReason("");
    setApprovalChecks([false, false, false]);
    setApprovalError("");
    setIssuedId("");
  }

  async function confirmDirectApproval() {
    if (!selected || approvalLock.current) return;

    if (
      (!documentApproval && approvalReason.trim().length < 5) ||
      approvalReason.trim().length > 1000 ||
      !approvalChecks.every(Boolean)
    ) {
      setApprovalError(
        "Enter a reason and confirm all required checks."
      );
      return;
    }

    approvalLock.current = true;
    setApprovalBusy(true);
    setApprovalError("");

    try {
      const { data, error } = await supabase.rpc(
        documentApproval
          ? "approve_pba_test_registration_with_documents"
          : "approve_pba_test_registration",
        {
          p_review_id: selected.review_id,
          p_review_type: selected.review_type,
          ...(!documentApproval
            ? { p_reason: approvalReason.trim() }
            : {}),
          p_relationship_confirmed: approvalChecks[0],
          p_duplicate_check_completed: approvalChecks[1],
          p_consent_confirmed: approvalChecks[2],
        }
      );

      if (error) throw error;

      if (
        typeof data !== "string" ||
        !/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(data) ||
        !/[A-Z]/.test(data) ||
        !/[2-9]/.test(data)
      ) {
        throw new Error(
          "Approval response could not be confirmed. Refresh applications before retrying."
        );
      }

      setIssuedId(data);

    } catch (err) {
      setApprovalError(
        err && typeof err === "object" && "message" in err
          ? String(err.message)
          : "Unable to approve registration."
      );
    } finally {
      approvalLock.current = false;
      setApprovalBusy(false);
    }
  }

  function openApplications() {
    resetApproval();
    closePreview();
    setItems([]);
    setSelected(null);
    setSearch("");
    setFilter("all");
    setSort("surname");
    setError("");
    setLoading(true);
    setVisible(true);
  }

  function closeApplications() {
    closePreview();
    setSavedAssessments({});
    setVisible(false);
    setSelected(null);
    setItems([]);
    setSearch("");
    setError("");
  }

  function closeCurrentWindow() {
    if (approvalLock.current) return;

    if (issuedId) {
      resetApproval();
      setSelected(null);
      refreshApplications();
      return;
    }

    if (directApproval) {
      resetApproval();
      return;
    }

    if (preview || previewLoading) {
      closePreview();
      return;
    }

    closePreview();

    if (selected) {
      setSelected(null);
    } else {
      closeApplications();
    }
  }

  function refreshApplications() {
    closePreview();
    setSavedAssessments({});
    setSelected(null);
    setItems([]);
    setError("");
    setLoading(true);
    setAttempt((value) => value + 1);
  }

  useEffect(() => {
    if (!visible) return;

    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const { data, error: rpcError } = await supabase.rpc(
          "get_pba_admin_verification_applications"
        );

        if (!active) return;

        if (rpcError) {
          throw new Error(rpcError.message);
        }

        if (!Array.isArray(data)) {
          throw new Error("Invalid application response.");
        }

        setItems(data as Application[]);
      } catch (err) {
        if (!active) return;

        setItems([]);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load applications."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [visible, attempt]);

  const filtered = useMemo(() => {
    const terms = normalise(search).split(/\s+/).filter(Boolean);

    return items
      .filter((item) => {
        const name = normalise(
          `${item.first_name} ${item.last_name}`
        );

        if (!terms.every((term) => name.includes(term))) {
          return false;
        }

        switch (filter) {
          case "received":
            return item.documents.some(
              (doc) => doc.status !== "rejected"
            );

          case "missing":
            return missingDocuments(item).length > 0;

          case "screening":
            return item.documents.some(
              (doc) => doc.status === "quarantined"
            );

          case "screened":
            return item.documents.some(
              (doc) => doc.status === "available_for_review"
            );

          default:
            return true;
        }
      })
      .sort((a, b) => {
        if (sort === "first") {
          return (
            compareNames(a.first_name, b.first_name) ||
            compareNames(a.last_name, b.last_name)
          );
        }

        if (sort === "oldest") {
          return (
            new Date(a.submitted_at).getTime() -
            new Date(b.submitted_at).getTime()
          );
        }

        if (sort === "newest") {
          return (
            new Date(b.submitted_at).getTime() -
            new Date(a.submitted_at).getTime()
          );
        }

        return (
          compareNames(a.last_name, b.last_name) ||
          compareNames(a.first_name, b.first_name)
        );
      });
  }, [items, search, filter, sort]);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          `Outstanding applications, ${pendingCount} pending`
        }
        style={styles.dashboardButton}
        onPress={openApplications}
      >
        <Text style={styles.dashboardButtonText}>
          Outstanding applications
        </Text>

        <View style={styles.count}>
          <Text style={styles.countText}>{pendingCount}</Text>
        </View>

        <Text style={styles.arrow}>{"›"}</Text>
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={closeCurrentWindow}
      >
        <View style={styles.overlay}>
          <View
            style={styles.window}
            accessibilityViewIsModal
          >
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.brand}>PBA ADMINISTRATION</Text>

                <Text style={styles.title}>
                  {preview
                    ? "Document preview"
                    : selected
                      ? "Review application"
                      : "Outstanding applications"}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close window"
                onPress={closeCurrentWindow}
                style={styles.closeButton}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            {directApproval ? (
              <>
                <ScrollView
                  key="direct-approval"
                  style={styles.scroll}
                  contentContainerStyle={styles.content}
                >
                  {issuedId ? (
                    <View style={styles.approvalSuccess}>
                      <Text style={styles.approvalSuccessTitle}>
                        Registration approved!
                      </Text>

                      <Text style={styles.caption}>
                        Permanent PBA player ID
                      </Text>

                      <Text
                        selectable
                        style={styles.permanentId}
                      >
                        {issuedId}
                      </Text>

                      <Text style={styles.caption}>
                        Fictional development registration.
                        {documentApproval
                          ? "Fictional document-based approval recorded."
                          : "Direct administrator approval recorded."}
                      </Text>
                    </View>
                  ) : (
                    <>
                      <Text style={styles.playerName}>
                        {documentApproval
                          ? "Document-based registration approval"
                          : "Instant registration approval"}
                      </Text>

                      <View style={styles.notice}>
                        <Text style={styles.caption}>
                          {documentApproval
                            ? "Both required fictional documents must have accepted assessments. This action issues a permanent player ID."
                            : "Supporting documents are not required for direct administrator approval. This action issues a permanent player ID."}
                          {" Fictional development applications only."}
                        </Text>
                      </View>

                      {!documentApproval && (
                        <>
                      <Text style={styles.sectionTitle}>
                        Reason for approval
                      </Text>

                      <TextInput
                        value={approvalReason}
                        onChangeText={setApprovalReason}
                        editable={!approvalBusy}
                        placeholder="Enter approval reason..."
                        placeholderTextColor="#94a3b8"
                        multiline
                        maxLength={1000}
                        style={styles.approvalInput}
                      />
                        </>
                      )}

                      <Text style={styles.sectionTitle}>
                        Required checks
                      </Text>

                      {[
                        "Account relationship and authority confirmed",
                        "Duplicate identity checks completed",
                        "Required consent confirmed",
                      ].map((label, index) => (
                        <Pressable
                          key={label}
                          accessibilityRole="checkbox"
                          accessibilityState={{
                            checked: approvalChecks[index],
                            disabled: approvalBusy,
                          }}
                          disabled={approvalBusy}
                          onPress={() =>
                            setApprovalChecks((previous) =>
                              previous.map((value, i) =>
                                i === index ? !value : value
                              )
                            )
                          }
                          style={styles.approvalCheckRow}
                        >
                          <View style={[
                            styles.approvalCheckbox,
                            approvalChecks[index] && {
                              backgroundColor: "#0066ff",
                              borderColor: "#0066ff",
                            },
                          ]}>
                            <Text style={{ color: "#ffffff" }}>
                              {approvalChecks[index] ? "✓" : ""}
                            </Text>
                          </View>

                          <Text style={styles.approvalCheckLabel}>
                            {label}
                          </Text>
                        </Pressable>
                      ))}

                      {approvalError ? (
                        <View style={styles.error}>
                          <Text style={styles.errorText}>
                            {approvalError}
                          </Text>
                        </View>
                      ) : null}

                      <Pressable
                        accessibilityRole="button"
                        disabled={
                          approvalBusy ||
                          (!documentApproval && approvalReason.trim().length < 5) ||
                          !approvalChecks.every(Boolean)
                        }
                        onPress={() => void confirmDirectApproval()}
                        style={[
                          styles.acceptButton,
                          (
                            approvalBusy ||
                            (!documentApproval && approvalReason.trim().length < 5) ||
                            !approvalChecks.every(Boolean)
                          ) && { opacity: 0.45 },
                        ]}
                      >
                        <Text style={styles.primaryText}>
                          {approvalBusy
                            ? "Approving registration..."
                            : "Confirm approval & issue PBA ID"}
                        </Text>
                      </Pressable>
                    </>
                  )}
                </ScrollView>

                <View style={styles.footer}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={approvalBusy}
                    onPress={closeCurrentWindow}
                    style={styles.primaryButton}
                  >
                    <Text style={styles.primaryText}>
                      {issuedId ? "Return to applications" : "Cancel"}
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : preview ? (
              <>
                <ScrollView
                  key="document-preview"
                  style={styles.scroll}
                  contentContainerStyle={styles.content}
                >
                  <Text style={styles.playerName}>
                    {preview.title}
                  </Text>

                  <View style={styles.notice}>
                    <Text style={styles.caption}>
                      Fictional development document.
                      Exact test-image fingerprint verified.
                      This is not identity verification.
                    </Text>
                  </View>

                  <Image
                    source={{ uri: preview.image }}
                    resizeMode="contain"
                    accessibilityLabel="Fictional test document"
                    style={styles.previewImage}
                  />

                  <Text style={styles.sectionTitle}>
                    Document assessment
                  </Text>

                  <Text style={styles.caption}>
                    Record a fictional test decision only.
                    This does not verify a real identity.
                  </Text>

                  {previewError ? (
                    <View style={styles.error}>
                      <Text style={styles.errorText}>
                        {previewError}
                      </Text>
                    </View>
                  ) : null}

                  {assessment ? (
                    <View style={[
                      styles.notice,
                      {
                        backgroundColor:
                          assessment === "accepted"
                            ? "#dcfce7"
                            : "#fee2e2",
                      },
                    ]}>
                      <Text style={{
                        fontWeight: "700",
                        color:
                          assessment === "accepted"
                            ? "#166534"
                            : "#991b1b",
                      }}>
                        {assessment === "accepted"
                          ? "Test document accepted"
                          : "Test document rejected"}
                      </Text>

                      <Text style={styles.caption}>
                        Fictional assessment saved successfully.
                      </Text>
                    </View>
                  ) : (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        disabled={assessing}
                        onPress={() =>
                          void assessDocument("accepted")
                        }
                        style={[
                          styles.acceptButton,
                          assessing && { opacity: 0.5 },
                        ]}
                      >
                        <Text style={styles.primaryText}>
                          {assessing
                            ? "Saving assessment..."
                            : "Accept document"}
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        disabled={assessing}
                        onPress={() =>
                          void assessDocument("rejected")
                        }
                        style={[
                          styles.rejectButton,
                          assessing && { opacity: 0.5 },
                        ]}
                      >
                        <Text style={styles.rejectText}>
                          Reject document
                        </Text>
                      </Pressable>
                    </>
                  )}

                  <Text style={styles.caption}>
                    The original document remains quarantined.
                    Registration approval is not enabled.
                  </Text>
                </ScrollView>

                <View style={styles.footer}>
                  <Pressable
                    accessibilityRole="button"
                    style={styles.primaryButton}
                    onPress={closePreview}
                  >
                    <Text style={styles.primaryText}>
                      Close document
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : selected ? (
              <>
                <ScrollView
                  key={`review-${selected.review_id}`}
                  style={styles.scroll}
                  contentContainerStyle={styles.content}
                >
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      closePreview();
                      setSelected(null);
                    }}
                  >
                    <Text style={styles.backText}>
                      {"‹ Back to applications"}
                    </Text>
                  </Pressable>

                  <View style={styles.panel}>
                    <Text style={styles.playerName}>
                      {selected.first_name} {selected.last_name}
                    </Text>

                    <Text style={styles.pending}>
                      Registration pending
                    </Text>

                    <Text style={styles.caption}>
                      Applicant: {
                        relationshipLabels[selected.relationship] ??
                        selected.relationship
                      }
                    </Text>

                    <Text style={styles.caption}>
                      Submitted: {
                        new Date(
                          selected.submitted_at
                        ).toLocaleDateString("en-GB")
                      }
                    </Text>

                    <Text style={styles.caption}>
                      Application reference: {
                        selected.review_id.slice(0, 8).toUpperCase()
                      }
                    </Text>
                  </View>

                  <Text style={styles.sectionTitle}>
                    Supporting documents
                  </Text>

                  {selected.documents.length === 0 && (
                    <View style={styles.panel}>
                      <Text style={styles.caption}>
                        No documents submitted yet.
                      </Text>
                    </View>
                  )}

                  {previewError ? (
                    <View style={styles.error}>
                      <Text style={styles.errorText}>
                        {previewError}
                      </Text>
                    </View>
                  ) : null}

                  {selected.documents.map((doc) => (
                    <View
                      key={doc.evidence_id}
                      style={styles.document}
                    >
                      <Text style={styles.documentTitle}>
                        {documentLabels[doc.document_type] ??
                          doc.document_type}
                      </Text>

                      <Text
                        style={[
                          styles.caption,
                          {
                            color:
                              doc.status === "available_for_review"
                                ? "#15803d"
                                : doc.status === "rejected"
                                  ? "#b91c1c"
                                  : "#92400e",
                          },
                        ]}
                      >
                        {statusLabels[doc.status] ?? doc.status}
                      </Text>

                      {savedAssessments[doc.evidence_id] && (
                        <View style={{
                          padding: 10,
                          borderRadius: 8,
                          backgroundColor:
                            savedAssessments[doc.evidence_id] ===
                            "accepted"
                              ? "#dcfce7"
                              : "#fee2e2",
                        }}>
                          <Text style={{
                            fontWeight: "700",
                            color:
                              savedAssessments[doc.evidence_id] ===
                              "accepted"
                                ? "#166534"
                                : "#991b1b",
                          }}>
                            {savedAssessments[doc.evidence_id] ===
                            "accepted"
                              ? "Test document accepted"
                              : "Test document rejected"}
                          </Text>

                          <Text style={styles.caption}>
                            Fictional assessment only
                          </Text>
                        </View>
                      )}

                      {doc.status === "quarantined" && (
                        <Pressable
                          accessibilityRole="button"
                          disabled={previewLoading}
                          onPress={() => {
                            if (previewLoading) return;
                            setLoadingDocument(doc);
                            void viewDocument(doc);
                          }}
                          style={[
                            styles.primaryButton,
                            previewLoading && { opacity: 0.5 },
                          ]}
                        >
                          <Text style={styles.primaryText}>
                            {previewLoading && loadingDocument === doc
                              ? "Checking test document..."
                              : "View test document"}
                          </Text>
                        </Pressable>
                      )}

                      {doc.uploaded_at && (
                        <Text style={styles.caption}>
                          Uploaded: {
                            new Date(
                              doc.uploaded_at
                            ).toLocaleDateString("en-GB")
                          }
                        </Text>
                      )}
                    </View>
                  ))}

                  {missingDocuments(selected).length > 0 && (
                    <>
                      <Text style={styles.sectionTitle}>
                        Expected documents outstanding
                      </Text>

                      {missingDocuments(selected).map((type) => (
                        <View key={type} style={styles.document}>
                          <Text style={styles.documentTitle}>
                            {documentLabels[type]}
                          </Text>

                          <Text style={styles.caption}>
                            No current submission
                          </Text>
                        </View>
                      ))}
                    </>
                  )}

                  <Text style={styles.sectionTitle}>
                    Registration decision
                  </Text>

                  <View style={styles.notice}>
                    <Text style={styles.caption}>
                      Direct administrator approval is available
                      for designated fictional test applications.
                      Document-based approval requires accepted
                      mandatory document assessments.
                    </Text>

                    <Pressable
                      accessibilityRole="button"
                      style={[
                        styles.primaryButton,
                        { marginTop: 12 },
                      ]}
                      onPress={() => {
                        resetApproval();
                        setDirectApproval(true);
                      }}
                    >
                      <Text style={styles.primaryText}>
                        Approve without documentation
                      </Text>
                    </Pressable>

                    {selected?.review_id ===
                      "9425bf08-29a7-4320-bff4-e39c47e027d9" && (
                      <Pressable
                        accessibilityRole="button"
                        style={[
                          styles.acceptButton,
                          { marginTop: 12 },
                        ]}
                        onPress={() => {
                          resetApproval();
                          setDocumentApproval(true);
                          setDirectApproval(true);
                        }}
                      >
                        <Text style={styles.primaryText}>
                          Approve registration & issue PBA ID
                        </Text>
                      </Pressable>
                    )}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: true }}
                    disabled
                    style={styles.disabledButton}
                  >
                    <Text style={styles.disabledText}>
                      Approve registration &amp; issue ID
                    </Text>
                  </Pressable>

                  <View style={styles.decisionRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ disabled: true }}
                      disabled
                      style={styles.disabledSecondary}
                    >
                      <Text style={styles.disabledText}>
                        Request evidence
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ disabled: true }}
                      disabled
                      style={styles.disabledSecondary}
                    >
                      <Text style={styles.disabledText}>
                        Reject
                      </Text>
                    </Pressable>
                  </View>
                </ScrollView>

                <View style={styles.footer}>
                  <Pressable
                    accessibilityRole="button"
                    style={styles.secondaryButton}
                    onPress={() => {
                      closePreview();
                      setSelected(null);
                    }}
                  >
                    <Text style={styles.secondaryText}>
                      Return to applications
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <ScrollView
                  key="application-list"
                  style={styles.scroll}
                  contentContainerStyle={styles.content}
                  keyboardShouldPersistTaps="handled"
                >
                  <TextInput
                    accessibilityLabel="Search player name"
                    placeholder="Search player name..."
                    placeholderTextColor="#94a3b8"
                    value={search}
                    onChangeText={setSearch}
                    autoCorrect={false}
                    style={styles.search}
                  />

                  <Text style={styles.filterLabel}>
                    Filter applications
                  </Text>

                  <View style={styles.chips}>
                    {filters.map((option) => (
                      <Pressable
                        key={option.value}
                        accessibilityRole="button"
                        accessibilityState={{
                          selected: filter === option.value,
                        }}
                        onPress={() => setFilter(option.value)}
                        style={[
                          styles.chip,
                          filter === option.value &&
                            styles.activeChip,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            filter === option.value &&
                              styles.activeChipText,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.filterLabel}>Sort by</Text>

                  <View style={styles.chips}>
                    {sorts.map((option) => (
                      <Pressable
                        key={option.value}
                        accessibilityRole="button"
                        accessibilityState={{
                          selected: sort === option.value,
                        }}
                        onPress={() => setSort(option.value)}
                        style={[
                          styles.chip,
                          sort === option.value &&
                            styles.activeChip,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            sort === option.value &&
                              styles.activeChipText,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {loading && (
                    <View style={styles.loading}>
                      <ActivityIndicator color="#0066ff" />
                      <Text style={styles.caption}>
                        Loading applications...
                      </Text>
                    </View>
                  )}

                  {error ? (
                    <View style={styles.error}>
                      <Text style={styles.errorText}>{error}</Text>
                    </View>
                  ) : null}

                  {!loading && !error && (
                    <>
                      <Text style={styles.caption}>
                        {filtered.length} of {items.length}
                        {" accessible applications"}
                      </Text>

                      {filtered.length === 0 && (
                        <View style={styles.panel}>
                          <Text style={styles.caption}>
                            No matching applications.
                          </Text>
                        </View>
                      )}

                      {filtered.map((item) => {
                        const hasQuarantine = item.documents.some(
                          (doc) => doc.status === "quarantined"
                        );

                        const hasMissing =
                          missingDocuments(item).length > 0;

                        return (
                          <Pressable
                            key={
                              `${item.review_type}:${item.review_id}`
                            }
                            accessibilityRole="button"
                            accessibilityLabel={
                              `Review ${item.first_name} ${item.last_name}`
                            }
                            style={styles.applicationRow}
                            onPress={() => {
                              closePreview();
                              setSelected(item);
                            }}
                          >
                            <View style={styles.avatar}>
                              <Text style={styles.avatarText}>
                                {item.first_name.charAt(0)}
                                {item.last_name.charAt(0)}
                              </Text>
                            </View>

                            <View style={styles.applicationInfo}>
                              <Text style={styles.applicationName}>
                                {item.first_name} {item.last_name}
                              </Text>

                              <Text style={styles.caption}>
                                {
                                  relationshipLabels[
                                    item.relationship
                                  ] ?? item.relationship
                                }
                                {" · "}
                                {item.documents.length}
                                {" document(s)"}
                              </Text>

                              <Text style={styles.pending}>
                                {hasQuarantine
                                  ? "Awaiting screening"
                                  : hasMissing
                                    ? "Outstanding documents"
                                    : "Registration pending"}
                              </Text>
                            </View>

                            <Text style={styles.listArrow}>{"›"}</Text>
                          </Pressable>
                        );
                      })}
                    </>
                  )}
                </ScrollView>

                <View style={styles.footer}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={loading}
                    onPress={refreshApplications}
                    style={[
                      styles.secondaryButton,
                      loading && { opacity: 0.5 },
                    ]}
                  >
                    <Text style={styles.secondaryText}>
                      Refresh applications
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    onPress={closeApplications}
                    style={styles.primaryButton}
                  >
                    <Text style={styles.primaryText}>
                      Close
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  approvalInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 14,
    minHeight: 100,
    color: "#0f172a",
    backgroundColor: "#ffffff",
    textAlignVertical: "top",
    fontSize: 15,
  },
  approvalCheckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  approvalCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "#94a3b8",
    alignItems: "center",
    justifyContent: "center",
  },
  approvalCheckLabel: {
    flex: 1,
    color: "#0f172a",
    fontSize: 15,
  },
  approvalSuccess: {
    padding: 24,
    borderRadius: 14,
    backgroundColor: "#dcfce7",
    alignItems: "center",
    gap: 16,
  },
  approvalSuccessTitle: {
    color: "#166534",
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  permanentId: {
    color: "#0066ff",
    fontSize: 36,
    fontWeight: "800",
    letterSpacing: 4,
  },
  acceptButton: {
    backgroundColor: "#15803d",
    padding: 14,
    borderRadius: 10,
  },
  rejectButton: {
    borderWidth: 1,
    borderColor: "#dc2626",
    padding: 14,
    borderRadius: 10,
    backgroundColor: "#ffffff",
  },
  rejectText: {
    color: "#b91c1c",
    textAlign: "center",
    fontWeight: "700",
  },
  previewImage: {
    width: "100%",
    aspectRatio: 1.5,
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
  },
  dashboardButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0066ff",
    padding: 16,
    borderRadius: 10,
    gap: 10,
  },
  dashboardButtonText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#ffffff",
  },
  count: {
    backgroundColor: "#ffffff",
    minWidth: 30,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 20,
    alignItems: "center",
  },
  countText: {
    fontWeight: "800",
    color: "#0066ff",
  },
  arrow: {
    color: "#ffffff",
    fontSize: 26,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.65)",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  window: {
    width: "100%",
    maxWidth: 720,
    maxHeight: "92%",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    overflow: "hidden",
    flexShrink: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerText: {
    flex: 1,
    gap: 5,
  },
  brand: {
    fontSize: 11,
    fontWeight: "800",
    color: "#0066ff",
    letterSpacing: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    fontSize: 26,
    color: "#334155",
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    padding: 18,
    gap: 14,
  },
  search: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    backgroundColor: "#f8fafc",
    padding: 14,
    fontSize: 16,
    color: "#111827",
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  chip: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  activeChip: {
    backgroundColor: "#0066ff",
    borderColor: "#0066ff",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  activeChipText: {
    color: "#ffffff",
  },
  applicationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 14,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#e8f1ff",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#0066ff",
    fontWeight: "800",
    fontSize: 15,
  },
  applicationInfo: {
    flex: 1,
    gap: 4,
  },
  applicationName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  listArrow: {
    fontSize: 26,
    color: "#64748b",
  },
  caption: {
    fontSize: 13,
    lineHeight: 20,
    color: "#64748b",
  },
  pending: {
    color: "#92400e",
    fontSize: 12,
    fontWeight: "700",
  },
  backText: {
    color: "#0066ff",
    fontWeight: "700",
    paddingVertical: 5,
  },
  panel: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  playerName: {
    fontSize: 23,
    fontWeight: "800",
    color: "#111827",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  document: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    padding: 14,
    gap: 5,
  },
  documentTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  notice: {
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
    padding: 14,
  },
  disabledButton: {
    backgroundColor: "#e2e8f0",
    padding: 14,
    borderRadius: 10,
  },
  disabledText: {
    textAlign: "center",
    color: "#64748b",
    fontWeight: "700",
  },
  decisionRow: {
    flexDirection: "row",
    gap: 10,
  },
  disabledSecondary: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
  },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  secondaryButton: {
    flexGrow: 1,
    padding: 13,
    backgroundColor: "#f1f5f9",
    borderRadius: 9,
  },
  secondaryText: {
    textAlign: "center",
    fontWeight: "700",
    color: "#334155",
  },
  primaryButton: {
    flexGrow: 1,
    padding: 13,
    backgroundColor: "#0066ff",
    borderRadius: 9,
  },
  primaryText: {
    textAlign: "center",
    color: "#ffffff",
    fontWeight: "700",
  },
  loading: {
    alignItems: "center",
    padding: 20,
    gap: 10,
  },
  error: {
    backgroundColor: "#fef2f2",
    borderRadius: 10,
    padding: 14,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 14,
  },
});
