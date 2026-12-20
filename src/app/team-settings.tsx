import VenueFields, { emptyVenue } from "../components/VenueFields";
import TeamVenuePicker from "../components/TeamVenuePicker";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useState } from "react";

import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import ActionButton from "../components/ActionButton";
import ClubLogo from "../components/ClubLogo";

import { useClubs } from "../context/ClubContext";
import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

import { hasTeamValidationErrors, validateTeamInput } from "../lib/teams";

import { capitaliseWords } from "../lib/formatting";
import type { Team, TeamValidationErrors, UpdateTeamInput } from "../types";

// ==========================================
// AVAILABLE AGE GROUPS
// ==========================================

const ageGroups = [
  ...Array.from({ length: 14 }, (_, index) => `Under ${index + 5}s`),
  "Under 21s",
  "Under 23s",
  "Open Age",
  "Veterans",
];

// ==========================================
// TEAM SETTINGS SCREEN
// ==========================================

export default function TeamSettingsScreen() {
  const router = useRouter();

  const { activeClub, activeTeam, updateTeam, archiveTeam } = useClubs();

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  // ========================================
  // NO TEAM SELECTED
  // ========================================

  if (!activeTeam) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.pageTitle}>No Team Selected</Text>

        <Text style={styles.description}>
          Please select an active team before accessing Team Settings.
        </Text>

        <ActionButton
          label="Return to Club Dashboard"
          onPress={() => router.replace("/club-dashboard")}
          variant="primary"
        />
      </ScrollView>
    );
  }

  // The key ensures that each team receives
  // its own independent settings form.

  return (
    <TeamSettingsForm
      key={activeTeam.id}
      team={activeTeam}
      clubName={activeClub?.name ?? "Independent Team"}
      theme={theme}
      onSave={(input) => updateTeam(activeTeam.id, input)}
      onArchive={() => {
        archiveTeam(activeTeam.id);

        router.dismissTo("/club-dashboard");
      }}
      onBack={() => router.dismissTo("/team-dashboard")}
    />
  );
}

// ==========================================
// TEAM SETTINGS FORM PROPERTIES
// ==========================================

interface TeamSettingsFormProps {
  team: Team;
  clubName: string;
  theme: ThemeColours;

  onSave: (input: UpdateTeamInput) => void;

  onArchive: () => void;

  onBack: () => void;
}

// ==========================================
// TEAM SETTINGS FORM
// ==========================================

function TeamSettingsForm({
  team,
  clubName,
  theme,
  onSave,
  onArchive,
  onBack,
}: TeamSettingsFormProps) {
  const styles = createStyles(theme);

  const clubId = team.clubId ?? undefined;

  // ========================================
  // EDITABLE TEAM INFORMATION
  // ========================================

  const [name, setName] = useState(team.name);

  const [ageGroup, setAgeGroup] = useState(team.ageGroup);

  const [showAgeGroups, setShowAgeGroups] = useState(false);

  // ========================================
  // VALIDATION AND FEEDBACK
  // ========================================

  const [errors, setErrors] = useState<TeamValidationErrors>({});

  const [successMessage, setSuccessMessage] = useState("");

  const [errorMessage, setErrorMessage] = useState("");

  const [codeCopied, setCodeCopied] = useState(false);

  // ========================================
  // CONFIRMATION STATES
  // ========================================

  const [confirmArchive, setConfirmArchive] = useState(false);

  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // ========================================
  // DETECT UNSAVED CHANGES
  // ========================================

  const hasChanges =
    name.trim() !== team.name || ageGroup.trim() !== team.ageGroup;

  // ========================================
  // CLEAR FEEDBACK
  // ========================================

  function clearFeedback() {
    setSuccessMessage("");
    setErrorMessage("");
    setConfirmDiscard(false);
  }

  // ========================================
  // SAVE TEAM DETAILS
  // ========================================

  function handleSave() {
    clearFeedback();

    const input: UpdateTeamInput = {
      name: name.trim(),
      ageGroup: ageGroup.trim(),

      // Season remains read-only until
      // season management is introduced.
      season: team.season,
    };

    const validationErrors = validateTeamInput({
      ...input,
      clubId: team.clubId,
    });

    setErrors(validationErrors);

    if (hasTeamValidationErrors(validationErrors)) {
      return;
    }

    try {
      onSave(input);

      setName(input.name);
      setAgeGroup(input.ageGroup);

      setSuccessMessage("Team details updated successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to update team details.",
      );
    }
  }

  // ========================================
  // RESET UNSAVED CHANGES
  // ========================================

  function handleReset() {
    setName(team.name);
    setAgeGroup(team.ageGroup);

    setErrors({});
    setShowAgeGroups(false);

    clearFeedback();
  }

  // ========================================
  // COPY JOINING CODE
  // ========================================

  async function handleCopyCode() {
    setCodeCopied(false);
    setErrorMessage("");

    try {
      const copied = await Clipboard.setStringAsync(team.joiningCode);

      if (!copied) {
        throw new Error("Clipboard access was unavailable.");
      }

      setCodeCopied(true);
    } catch {
      setErrorMessage(
        "Unable to copy the joining code. You can select and copy it manually.",
      );
    }
  }

  // ========================================
  // ARCHIVE TEAM
  // ========================================

  function handleArchive() {
    setErrorMessage("");

    try {
      onArchive();
    } catch (error) {
      setConfirmArchive(false);

      setErrorMessage(
        error instanceof Error ? error.message : "Unable to archive this team.",
      );
    }
  }

  // ========================================
  // RETURN TO TEAM DASHBOARD
  // ========================================

  function handleBack() {
    // Prevent accidental loss of unsaved
    // changes when using our return button.

    if (hasChanges) {
      setConfirmDiscard(true);
      return;
    }

    onBack();
  }

  // ========================================
  // SCREEN CONTENT
  // ========================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* ==================================
          TEAM BRANDING
          ================================== */}

      <View style={styles.branding}>
        <ClubLogo
          clubId={clubId}
          clubName={clubName}
          size={85}
          style={{
            marginBottom: spacing.lg,
          }}
        />

        <Text style={styles.teamTitle}>
          {team.ageGroup} {team.name}
        </Text>

        <Text style={styles.clubName}>{clubName}</Text>

        <Text style={styles.season}>Season {team.season}</Text>
      </View>

      {/* ==================================
          TEAM DETAILS
          ================================== */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Team Details</Text>

        <Text style={styles.description}>
          Manage your team's name and age group.
        </Text>

        {/* TEAM NAME */}

        <Text style={styles.label}>Team name</Text>

        <TextInput
          style={[styles.input, errors.name ? styles.inputError : undefined]}
          value={name}
          onChangeText={(value) => {
            setName(capitaliseWords(value));

            setErrors((previous) => ({
              ...previous,
              name: undefined,
            }));

            clearFeedback();
          }}
          placeholder="Enter team name"
          placeholderTextColor={theme.placeholder}
          maxLength={100}
          accessibilityLabel="Team name"
        />

        {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

        {/* AGE GROUP */}

        <Text style={styles.label}>Age group</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Select age group"
          accessibilityState={{
            expanded: showAgeGroups,
          }}
          onPress={() => setShowAgeGroups((previous) => !previous)}
          style={[
            styles.dropdown,
            errors.ageGroup ? styles.inputError : undefined,
          ]}
        >
          <Text style={styles.dropdownText}>{ageGroup}</Text>

          <Text style={styles.dropdownArrow}>{showAgeGroups ? "▲" : "▼"}</Text>
        </Pressable>

        {showAgeGroups && (
          <View style={styles.dropdownList}>
            {ageGroups.map((group) => {
              const selected = group === ageGroup;

              return (
                <Pressable
                  key={group}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected,
                  }}
                  style={[
                    styles.dropdownOption,
                    selected ? styles.selectedOption : undefined,
                  ]}
                  onPress={() => {
                    setAgeGroup(group);
                    setShowAgeGroups(false);

                    setErrors((previous) => ({
                      ...previous,
                      ageGroup: undefined,
                    }));

                    clearFeedback();
                  }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      selected ? styles.selectedOptionText : undefined,
                    ]}
                  >
                    {group}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {errors.ageGroup && (
          <Text style={styles.errorText}>{errors.ageGroup}</Text>
        )}

        {/* CURRENT FOOTBALL SEASON */}

        <Text style={styles.label}>Current football season</Text>

        <View style={styles.readOnlyField}>
          <Text style={styles.readOnlyText}>{team.season}</Text>

          <Text>🔒</Text>
        </View>

        <Text style={styles.helpText}>
          Season changes will be available when season management is introduced.
        </Text>

        {/* PERMANENT TEAM REFERENCE */}

        <Text style={styles.label}>Permanent team reference</Text>

        <View style={styles.readOnlyField}>
          <Text style={styles.readOnlyText} selectable>
            {team.id}
          </Text>

          <Text>🔒</Text>
        </View>

        <Text style={styles.helpText}>
          This reference is unique to your team and cannot be changed.
        </Text>

        {/* UNSAVED CHANGES */}

        {hasChanges && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>You have unsaved changes.</Text>
          </View>
        )}

        {/* SAVE CONFIRMATION */}

        {successMessage !== "" && (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{successMessage}</Text>
          </View>
        )}

        <ActionButton
          label="Save Changes"
          onPress={handleSave}
          variant="primary"
          clubId={clubId}
          disabled={!hasChanges}
        />

        {hasChanges && (
          <ActionButton
            label="Reset Unsaved Changes"
            onPress={handleReset}
            variant="neutral"
          />
        )}
      </View>

      <TeamVenueSettings team={team} />

      {/* ==================================
          FIXED TEAM JOINING CODE
          ================================== */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Team Joining Code</Text>

        <Text style={styles.description}>
          Share this unique code with parents who wish to join your team.
        </Text>

        <View style={styles.joiningCodeCard}>
          <Text style={styles.joiningCodeLabel}>Your team's joining code</Text>

          <Text style={styles.joiningCode} selectable>
            {team.joiningCode}
          </Text>
        </View>

        <ActionButton
          label={codeCopied ? "Joining Code Copied ✓" : "Copy Joining Code"}
          onPress={handleCopyCode}
          variant="secondary"
          clubId={clubId}
        />

        <Text style={styles.helpText}>
          Your joining code remains the same when team details or managers
          change.
        </Text>

        <View style={styles.informationBox}>
          <Text style={styles.informationText}>
            Once membership management is available, parents will submit a
            request using this code. A manager must approve their request before
            they receive access.
          </Text>
        </View>
      </View>

      {/* ==================================
          TEAM STATUS
          ================================== */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Team Status</Text>

        <View style={styles.statusRow}>
          <Text style={styles.label}>Current status</Text>

          <View style={styles.activeBadge}>
            <Text style={styles.activeText}>Active</Text>
          </View>
        </View>

        <Text style={styles.description}>
          Archive this team if it is no longer operating. Its existing
          information will be retained.
        </Text>

        <Text style={styles.helpText}>
          Archived teams can be restored from the club dashboard once the
          restore controls are introduced.
        </Text>

        {!confirmArchive && (
          <ActionButton
            label="Archive Team"
            onPress={() => setConfirmArchive(true)}
            variant="danger"
            disabled={hasChanges}
          />
        )}

        {hasChanges && (
          <Text style={styles.helpText}>
            Save or reset your changes before archiving this team.
          </Text>
        )}

        {/* ARCHIVE CONFIRMATION */}

        {confirmArchive && (
          <View style={styles.dangerBox}>
            <Text style={styles.dangerTitle}>Archive this team?</Text>

            <Text style={styles.errorText}>
              This team will be removed from active team management. Its
              reference, joining code and existing details will be retained.
            </Text>

            <ActionButton
              label="Confirm Archive"
              onPress={handleArchive}
              variant="danger"
              disabled={hasChanges}
            />

            <ActionButton
              label="Cancel"
              onPress={() => setConfirmArchive(false)}
              variant="neutral"
            />
          </View>
        )}
      </View>

      {/* ==================================
          GENERAL ERROR MESSAGE
          ================================== */}

      {errorMessage !== "" && (
        <View style={styles.dangerBox}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      )}

      {/* ==================================
          DISCARD CHANGES CONFIRMATION
          ================================== */}

      {confirmDiscard && hasChanges && (
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>Discard unsaved changes?</Text>

          <Text style={styles.warningText}>
            Your unsaved changes will be lost if you leave this screen.
          </Text>

          <ActionButton
            label="Discard and Return"
            onPress={onBack}
            variant="danger"
          />

          <ActionButton
            label="Continue Editing"
            onPress={() => setConfirmDiscard(false)}
            variant="neutral"
          />
        </View>
      )}

      {/* ==================================
          DEVELOPMENT NOTICE
          ================================== */}

      <View style={styles.informationBox}>
        <Text style={styles.informationText}>
          Development mode: changes are stored temporarily in React Context.
          Permanent storage and authenticated manager permissions will be
          introduced later.
        </Text>
      </View>

      {/* ==================================
          RETURN TO DASHBOARD
          ================================== */}

      <ActionButton
        label="Return to Team Dashboard"
        onPress={handleBack}
        variant="neutral"
      />

      <Text style={styles.footer}>MatchVote Development Version</Text>
    </ScrollView>
  );
}

// ==========================================
// DYNAMIC STYLING
// ==========================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },

    container: {
      flexGrow: 1,
      width: "100%",
      maxWidth: layout.screenMaxWidth,
      alignSelf: "center",
      padding: spacing.xl,
      paddingBottom: spacing.xxxl,
    },

    pageTitle: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
      marginBottom: spacing.lg,
    },

    // TEAM BRANDING

    branding: {
      backgroundColor: theme.primary,
      borderRadius: radius.xl,
      padding: spacing.xl,
      alignItems: "center",
      marginBottom: spacing.xl,
      borderWidth: 1,
      borderColor: theme.border,
    },

    teamTitle: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.onPrimary,
      textAlign: "center",
      marginBottom: spacing.sm,
    },

    clubName: {
      fontSize: fontSize.lg,
      color: theme.onPrimary,
      textAlign: "center",
      marginBottom: spacing.sm,
    },

    season: {
      fontSize: fontSize.sm,
      color: theme.onPrimary,
    },

    // GENERAL CARDS

    card: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.xl,
      marginBottom: spacing.xl,
    },

    sectionTitle: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.md,
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 22,
      marginBottom: spacing.lg,
    },

    label: {
      fontSize: fontSize.sm,
      fontWeight: "600",
      color: theme.text,
      marginBottom: spacing.sm,
    },

    // EDITABLE INPUTS

    input: {
      backgroundColor: theme.surface,
      color: theme.text,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
      minHeight: 48,
      fontSize: fontSize.md,
      marginBottom: spacing.lg,
    },

    inputError: {
      borderColor: theme.danger,
    },

    // AGE GROUP DROPDOWN

    dropdown: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
      minHeight: 48,
      marginBottom: spacing.lg,
    },

    dropdownText: {
      color: theme.text,
      fontSize: fontSize.md,
    },

    dropdownArrow: {
      color: theme.secondaryText,
      fontSize: fontSize.xs,
    },

    dropdownList: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      overflow: "hidden",
      marginBottom: spacing.lg,
    },

    dropdownOption: {
      padding: spacing.md,
      backgroundColor: theme.surface,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },

    selectedOption: {
      backgroundColor: theme.primary,
    },

    optionText: {
      color: theme.text,
      fontSize: fontSize.md,
    },

    selectedOptionText: {
      color: theme.onPrimary,
      fontWeight: "bold",
    },

    // READ-ONLY FIELDS

    readOnlyField: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.surfaceSecondary,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
      minHeight: 48,
      marginBottom: spacing.sm,
    },

    readOnlyText: {
      color: theme.text,
      fontSize: fontSize.md,
      fontWeight: "600",
    },

    helpText: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      lineHeight: 20,
      marginBottom: spacing.lg,
    },

    // JOINING CODE

    joiningCodeCard: {
      backgroundColor: theme.secondary,
      borderRadius: radius.lg,
      padding: spacing.xl,
      alignItems: "center",
      marginBottom: spacing.lg,
    },

    joiningCodeLabel: {
      fontSize: fontSize.sm,
      color: theme.onSecondary,
      marginBottom: spacing.md,
      textAlign: "center",
    },

    joiningCode: {
      fontSize: fontSize.display,
      fontWeight: "bold",
      color: theme.onSecondary,
      letterSpacing: 4,
      textAlign: "center",
    },

    // TEAM STATUS

    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: spacing.lg,
    },

    activeBadge: {
      backgroundColor: theme.successBackground,
      borderRadius: radius.full,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },

    activeText: {
      color: theme.success,
      fontWeight: "bold",
      fontSize: fontSize.sm,
    },

    // SUCCESS MESSAGES

    successBox: {
      backgroundColor: theme.successBackground,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.lg,
    },

    successText: {
      color: theme.success,
      fontSize: fontSize.sm,
      lineHeight: 22,
    },

    // WARNING MESSAGES

    warningBox: {
      backgroundColor: theme.warningBackground,
      borderRadius: radius.md,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },

    warningTitle: {
      color: theme.warning,
      fontSize: fontSize.md,
      fontWeight: "bold",
      marginBottom: spacing.md,
    },

    warningText: {
      color: theme.warning,
      fontSize: fontSize.sm,
      lineHeight: 22,
      marginBottom: spacing.sm,
    },

    // ERROR AND ARCHIVE CONFIRMATIONS

    dangerBox: {
      backgroundColor: theme.dangerBackground,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: theme.danger,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },

    dangerTitle: {
      color: theme.danger,
      fontSize: fontSize.lg,
      fontWeight: "bold",
      marginBottom: spacing.md,
    },

    errorText: {
      color: theme.danger,
      fontSize: fontSize.sm,
      lineHeight: 22,
      marginBottom: spacing.md,
    },

    // INFORMATION AND DEVELOPMENT NOTICES

    informationBox: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.md,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },

    informationText: {
      color: theme.secondaryText,
      fontSize: fontSize.xs,
      lineHeight: 21,
    },

    footer: {
      color: theme.secondaryText,
      fontSize: fontSize.xs,
      textAlign: "center",
      marginTop: spacing.xxl,
    },
  });
}


function TeamVenueSettings({team}: {team: Team}) {
  const {getAvailableTeamVenues, getTeamHomeVenues, getDefaultTeamVenue, updateTeamVenues, addVenue} = useClubs();
  const clubId = team.clubId ?? undefined;
  const {theme} = useAppTheme(clubId);
  const styles = createStyles(theme);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState(emptyVenue);
  const [adding, setAdding] = useState(false);
  const venues = getAvailableTeamVenues(team.id);
  const homeIds = getTeamHomeVenues(team.id).map(v => v.id);
  const defaultId = getDefaultTeamVenue(team.id)?.id ?? null;
  function save(ids: string[], id: string | null) {
    try { updateTeamVenues(team.id, ids, id); setMessage("Home venues saved."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save venues."); }
  }
  return <View style={styles.card}>
    <Text style={styles.description}>Venue selections are saved immediately and apply to new fixtures only.</Text>
    <TeamVenuePicker venues={venues} homeIds={homeIds} defaultId={defaultId} onChange={save} clubId={clubId} />
    {team.clubId === null && <>
      {adding ? <>
        <VenueFields value={draft} onChange={setDraft} />
        <ActionButton label="Save New Venue" onPress={() => {try {addVenue(draft); setDraft(emptyVenue()); setAdding(false); setMessage("Venue added. Select it above.");} catch(error) {setMessage(error instanceof Error ? error.message : "Unable to add venue.");}}} />
        <ActionButton label="Cancel" variant="neutral" onPress={() => {setAdding(false); setDraft(emptyVenue());}} />
      </> : <ActionButton label="Add Home Venue" onPress={() => setAdding(true)} />}
    </>}
    {!!message && <Text style={styles.description}>{message}</Text>}
  </View>;
}
