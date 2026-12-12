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

import { useClubs } from "../context/ClubContext";

import {
  createTeam,
  getCurrentSeason,
  hasTeamValidationErrors,
  validateTeamInput,
} from "../lib/teams";

import type { Team, TeamValidationErrors } from "../types";

// ==========================================
// AVAILABLE AGE GROUPS
// ==========================================

// Generate age groups from Under 5s to Under 18s.
const ageGroups = [
  ...Array.from({ length: 14 }, (_, index) => `Under ${index + 5}s`),
  "Under 21s",
  "Under 23s",
  "Open Age",
  "Veterans",
];

// ==========================================
// TEAM REGISTRATION SCREEN
// ==========================================

export default function CreateTeamScreen() {
  const router = useRouter();

  // Access the selected club and team storage.
  const { activeClub, addTeam } = useClubs();

  // Team registration form.
  const [name, setName] = useState("");

  const [ageGroup, setAgeGroup] = useState("");

  const [season, setSeason] = useState(getCurrentSeason);

  // Control whether the age group list is visible.
  const [showAgeGroups, setShowAgeGroups] = useState(false);

  // Validation and registration state.
  const [errors, setErrors] = useState<TeamValidationErrors>({});

  const [createdTeam, setCreatedTeam] = useState<Team | null>(null);

  const [registrationError, setRegistrationError] = useState("");

  // ========================================
  // CREATE TEAM
  // ========================================

  function handleCreateTeam() {
    setRegistrationError("");

    // Ensure a club has been selected.
    if (!activeClub) {
      setRegistrationError("Please select a club before creating a team.");

      return;
    }

    // Collect the registration details.
    const input = {
      clubId: activeClub.id,
      name,
      ageGroup,
      season,
    };

    // Validate the information.
    const validationErrors = validateTeamInput(input);

    setErrors(validationErrors);

    if (hasTeamValidationErrors(validationErrors)) {
      return;
    }

    try {
      // Temporary user ID until authentication
      // is introduced.
      const userId = "demo-user-001";

      // Generate the complete team object.
      const newTeam = createTeam(input, userId);

      // Save the team to our shared Context.
      addTeam(newTeam);

      // Display the success screen.
      setCreatedTeam(newTeam);

      console.log("Team created:", newTeam);
    } catch (error) {
      console.error("Team registration failed:", error);

      setRegistrationError("Unable to create your team. Please try again.");
    }
  }

  // ========================================
  // NAVIGATION
  // ========================================

  function handleReturnToDashboard() {
    router.replace("/club-dashboard");
  }

  // ========================================
  // RESET FORM
  // ========================================

  function handleReset() {
    setName("");
    setAgeGroup("");
    setSeason(getCurrentSeason());
    setShowAgeGroups(false);
    setErrors({});
    setCreatedTeam(null);
    setRegistrationError("");
  }

  // ========================================
  // NO CLUB SELECTED
  // ========================================

  if (!activeClub) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.icon}>⚽</Text>

        <Text style={styles.title}>No Club Selected</Text>

        <Text style={styles.subtitle}>
          Please create or select a club before registering a team.
        </Text>

        <ActionButton
          label="Return to Club Dashboard"
          onPress={handleReturnToDashboard}
        />
      </ScrollView>
    );
  }

  // ========================================
  // REGISTRATION SUCCESS SCREEN
  // ========================================

  if (createdTeam) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.successIcon}>✓</Text>

        <Text style={styles.title}>Team Created!</Text>

        <Text style={styles.subtitle}>
          Your new team has been successfully registered.
        </Text>

        <View style={styles.card}>
          <Text style={styles.label}>Football club</Text>

          <Text style={styles.detail}>{activeClub.name}</Text>

          <Text style={styles.label}>Team name</Text>

          <Text style={styles.detail}>{createdTeam.name}</Text>

          <Text style={styles.label}>Age group</Text>

          <Text style={styles.detail}>{createdTeam.ageGroup}</Text>

          <Text style={styles.label}>Football season</Text>

          <Text style={styles.detail}>{createdTeam.season}</Text>

          <Text style={styles.label}>Team reference</Text>

          <Text style={styles.detail}>{createdTeam.id}</Text>

          <Text style={styles.label}>Team status</Text>

          <Text style={styles.activeText}>Active</Text>
        </View>

        {/* Display the team's unique joining code. */}
        <View style={styles.joiningCodeCard}>
          <Text style={styles.joiningCodeLabel}>Team Joining Code</Text>

          <Text style={styles.joiningCode} selectable>
            {createdTeam.joiningCode}
          </Text>

          <Text style={styles.joiningCodeDescription}>
            Parents will use this code to request membership of your team.
          </Text>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Development mode: this team is stored temporarily in React Context.
            Parent membership requests and permanent database storage will be
            introduced later.
          </Text>
        </View>

        <ActionButton
          label="Return to Club Dashboard"
          onPress={handleReturnToDashboard}
        />

        <ActionButton
          label="Register Another Team"
          onPress={handleReset}
          colour="#203329"
        />
      </ScrollView>
    );
  }

  // ========================================
  // TEAM REGISTRATION FORM
  // ========================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.icon}>⚽</Text>

      <Text style={styles.title}>Create Your Team</Text>

      <Text style={styles.subtitle}>Start building your squad.</Text>

      {/* Automatically display the selected club. */}
      <View style={styles.clubCard}>
        <Text style={styles.clubLabel}>Registering a team for</Text>

        <Text style={styles.clubName}>{activeClub.name}</Text>

        <Text style={styles.clubReference}>{activeClub.id}</Text>
      </View>

      <View style={styles.card}>
        {/* Team name */}
        <Text style={styles.label}>Team name *</Text>

        <TextInput
          style={[styles.input, errors.name && styles.inputError]}
          value={name}
          onChangeText={(value) => {
            setName(value);

            setErrors((previous) => ({
              ...previous,
              name: undefined,
            }));
          }}
          placeholder="e.g. Reds, Blues or Tigers"
          placeholderTextColor="#84958b"
          autoCapitalize="words"
          maxLength={100}
          accessibilityLabel="Team name"
        />

        {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

        <Text style={styles.helpText}>
          Enter a name to identify your team. You can have multiple teams within
          the same age group.
        </Text>

        {/* Age group selection */}
        <Text style={styles.label}>Age group *</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Select age group"
          accessibilityState={{
            expanded: showAgeGroups,
          }}
          style={[styles.dropdown, errors.ageGroup && styles.inputError]}
          onPress={() => setShowAgeGroups((previous) => !previous)}
        >
          <Text style={[styles.dropdownText, !ageGroup && styles.placeholder]}>
            {ageGroup || "Select an age group"}
          </Text>

          <Text style={styles.dropdownArrow}>{showAgeGroups ? "▲" : "▼"}</Text>
        </Pressable>

        {/* Display available age groups. */}
        {showAgeGroups && (
          <View style={styles.optionsContainer}>
            {ageGroups.map((group) => (
              <Pressable
                key={group}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: ageGroup === group,
                }}
                style={[
                  styles.option,
                  ageGroup === group && styles.selectedOption,
                ]}
                onPress={() => {
                  setAgeGroup(group);

                  setShowAgeGroups(false);

                  setErrors((previous) => ({
                    ...previous,
                    ageGroup: undefined,
                  }));
                }}
              >
                <Text style={styles.optionText}>{group}</Text>

                {ageGroup === group && <Text style={styles.checkmark}>✓</Text>}
              </Pressable>
            ))}
          </View>
        )}

        {errors.ageGroup && (
          <Text style={styles.errorText}>{errors.ageGroup}</Text>
        )}

        {/* Football season */}
        <Text style={styles.label}>Football season *</Text>

        <TextInput
          style={[styles.input, errors.season && styles.inputError]}
          value={season}
          onChangeText={(value) => {
            setSeason(value);

            setErrors((previous) => ({
              ...previous,
              season: undefined,
            }));
          }}
          placeholder="2026/27"
          placeholderTextColor="#84958b"
          maxLength={7}
          accessibilityLabel="Football season"
        />

        {errors.season && <Text style={styles.errorText}>{errors.season}</Text>}

        <Text style={styles.helpText}>
          The current season is automatically suggested. You can change it if
          required.
        </Text>

        <Text style={styles.requiredText}>* Required fields</Text>
      </View>

      {registrationError !== "" && (
        <Text style={styles.errorText}>{registrationError}</Text>
      )}

      <ActionButton label="Create Team" onPress={handleCreateTeam} />

      <ActionButton
        label="Cancel"
        onPress={handleReturnToDashboard}
        colour="#374151"
      />

      <Text style={styles.footer}>MatchVote Development Version</Text>
    </ScrollView>
  );
}

// ==========================================
// SCREEN STYLING
// ==========================================

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#101c16",
  },

  container: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
    padding: 24,
    paddingTop: 35,
    paddingBottom: 40,
  },

  icon: {
    fontSize: 52,
    textAlign: "center",
    marginBottom: 15,
  },

  successIcon: {
    fontSize: 65,
    color: "#4ade80",
    textAlign: "center",
    marginBottom: 15,
  },

  title: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 10,
  },

  subtitle: {
    fontSize: 16,
    color: "#b5c7bb",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 25,
  },

  clubCard: {
    backgroundColor: "#263b2e",
    borderWidth: 1,
    borderColor: "#405548",
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    alignItems: "center",
  },

  clubLabel: {
    fontSize: 13,
    color: "#b5c7bb",
    marginBottom: 8,
  },

  clubName: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 6,
  },

  clubReference: {
    fontSize: 14,
    color: "#4ade80",
  },

  card: {
    backgroundColor: "#203329",
    borderRadius: 14,
    padding: 20,
    marginBottom: 15,
  },

  label: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 8,
  },

  input: {
    backgroundColor: "#101c16",
    borderWidth: 1,
    borderColor: "#405548",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: "#ffffff",
    marginBottom: 8,
  },

  inputError: {
    borderColor: "#f87171",
  },

  errorText: {
    color: "#f87171",
    fontSize: 13,
    marginBottom: 10,
  },

  helpText: {
    fontSize: 12,
    color: "#a1b5a7",
    lineHeight: 18,
    marginBottom: 12,
  },

  dropdown: {
    backgroundColor: "#101c16",
    borderWidth: 1,
    borderColor: "#405548",
    borderRadius: 10,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  dropdownText: {
    fontSize: 16,
    color: "#ffffff",
  },

  placeholder: {
    color: "#84958b",
  },

  dropdownArrow: {
    fontSize: 12,
    color: "#4ade80",
  },

  optionsContainer: {
    backgroundColor: "#101c16",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#405548",
    overflow: "hidden",
    marginBottom: 12,
  },

  option: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#203329",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  selectedOption: {
    backgroundColor: "#166534",
  },

  optionText: {
    fontSize: 15,
    color: "#ffffff",
  },

  checkmark: {
    color: "#4ade80",
    fontWeight: "bold",
    fontSize: 18,
  },

  requiredText: {
    color: "#a1b5a7",
    fontSize: 12,
    marginTop: 12,
  },

  detail: {
    fontSize: 18,
    color: "#d1e0d5",
    marginBottom: 15,
  },

  activeText: {
    color: "#4ade80",
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 10,
  },

  joiningCodeCard: {
    backgroundColor: "#203329",
    borderWidth: 1,
    borderColor: "#4ade80",
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
    marginBottom: 20,
  },

  joiningCodeLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: "#ffffff",
    marginBottom: 15,
  },

  joiningCode: {
    fontSize: 36,
    fontWeight: "bold",
    letterSpacing: 5,
    color: "#4ade80",
    marginBottom: 15,
  },

  joiningCodeDescription: {
    fontSize: 13,
    color: "#b5c7bb",
    textAlign: "center",
    lineHeight: 20,
  },

  notice: {
    backgroundColor: "#263b2e",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
  },

  noticeText: {
    color: "#b5c7bb",
    fontSize: 13,
    lineHeight: 21,
  },

  footer: {
    color: "#84958b",
    fontSize: 12,
    textAlign: "center",
    marginTop: 35,
  },
});
