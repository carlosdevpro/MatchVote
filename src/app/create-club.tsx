import { useRouter } from "expo-router";
import { useState } from "react";
import { useLocale } from "../hooks/useLocale";

import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import ActionButton from "../components/ActionButton";
import VenueFields, { emptyVenue } from "../components/VenueFields";
import type { CreateVenueInput } from "../types";

// Import our shared club state.
import { useClubs } from "../context/ClubContext";

// Import our club creation and validation functions.
import {
  createClub,
  hasClubValidationErrors,
  validateClubInput,
} from "../lib/clubs";

import type { Club, ClubValidationErrors } from "../types";

import { capitaliseWords } from "../lib/formatting";

export default function CreateClubScreen() {
  const router = useRouter();

  // Access the function that saves clubs to Context.
  const { addClub } = useClubs();

  // Access application translations.
  const { t } = useLocale();

  // Registration form state.
  const [venueDrafts, setVenueDrafts] = useState<CreateVenueInput[]>([]);
  const [name, setName] = useState("");
  const [town, setTown] = useState("");
  const [country, setCountry] = useState("United Kingdom");

  // Validation and registration state.
  const [errors, setErrors] = useState<ClubValidationErrors>({});

  const [createdClub, setCreatedClub] = useState<Club | null>(null);

  const [registrationError, setRegistrationError] = useState("");

  // Handle club registration.
  function handleCreateClub() {
    setRegistrationError("");

    // Collect the information entered by the user.
    const input = {
      name,
      town,
      country,
    };

    // Validate the registration details.
    const validationErrors = validateClubInput(input);

    setErrors(validationErrors);

    // Stop registration if validation fails.
    if (hasClubValidationErrors(validationErrors)) {
      return;
    }

    try {
      // Temporary user ID until authentication
      // is introduced through Supabase.
      const userId = "demo-user-001";

      // Create the new club object.
      const newClub = createClub(input, userId);

      // Save the club to our shared Context.
      // This also makes it the active club.
      addClub(newClub, venueDrafts);

      // Display the registration success screen.
      setCreatedClub(newClub);

      console.log("Club created:", newClub);
    } catch (error) {
      console.error("Club registration failed:", error);

      setRegistrationError(error instanceof Error ? error.message : "Unable to create your club. Please try again.");
    }
  }

  // Open the dashboard for the newly created club.
  function handleOpenDashboard() {
    router.replace("/club-dashboard");
  }

  // Reset the registration form.
  // Previously registered clubs remain in Context.
  function handleReset() {
    setVenueDrafts([]);
    setName("");
    setTown("");
    setCountry("United Kingdom");
    setErrors({});
    setCreatedClub(null);
    setRegistrationError("");
  }

  // Registration success screen.
  if (createdClub) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.successIcon}>✓</Text>

        <Text style={styles.title}>Club Created!</Text>

        <Text style={styles.subtitle}>Welcome to MatchVote.</Text>

        {/* Display the registered club details. */}
        <View style={styles.card}>
          <Text style={styles.label}>Club name</Text>

          <Text style={styles.detail}>{createdClub.name}</Text>

          <Text style={styles.label}>Club reference</Text>

          <Text style={styles.clubId}>{createdClub.id}</Text>

          <Text style={styles.label}>Town / City</Text>

          <Text style={styles.detail}>
            {createdClub.town || "Not provided"}
          </Text>

          <Text style={styles.label}>Country</Text>

          <Text style={styles.detail}>{createdClub.country}</Text>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Development mode: your club has been saved temporarily in React
            Context. Permanent storage will be introduced when we connect our
            database.
          </Text>
        </View>

        {/* Navigate to our new dashboard. */}
        <ActionButton
          label="Open Club Dashboard"
          onPress={handleOpenDashboard}
        />

        {/* Register another club if required. */}
        <ActionButton
          label="Register Another Club"
          onPress={handleReset}
          colour="#203329"
        />
      </ScrollView>
    );
  }

  // Club registration form.
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.icon}>⚽</Text>

      <Text style={styles.title}>Create Your Club</Text>

      <Text style={styles.subtitle}>
        Start building your {t.sportLowercase} community.
      </Text>

      <View style={styles.card}>
        {/* Club name */}
        <Text style={styles.label}>Club name *</Text>

        <TextInput
          style={[styles.input, errors.name && styles.inputError]}
          value={name}
          onChangeText={(value) => {
            setName(capitaliseWords(value));

            setErrors((previous) => ({
              ...previous,
              name: undefined,
            }));
          }}
          placeholder={`Enter your ${t.sportLowercase} club name`}
          placeholderTextColor="#84958b"
          autoCapitalize="words"
          maxLength={100}
          accessibilityLabel="Club name"
        />

        {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

        {/* Town or city */}
        <Text style={styles.label}>Town / City (optional)</Text>

        <TextInput
          style={[styles.input, errors.town && styles.inputError]}
          value={town}
          onChangeText={(value) => {
            setTown(capitaliseWords(value));

            setErrors((previous) => ({
              ...previous,
              town: undefined,
            }));
          }}
          placeholder="Enter your town or city"
          placeholderTextColor="#84958b"
          autoCapitalize="words"
          maxLength={100}
          accessibilityLabel="Town or city"
        />

        {errors.town && <Text style={styles.errorText}>{errors.town}</Text>}

        {/* Country */}
        <Text style={styles.label}>Country *</Text>

        <TextInput
          style={[styles.input, errors.country && styles.inputError]}
          value={country}
          onChangeText={(value) => {
            setCountry(value);

            setErrors((previous) => ({
              ...previous,
              country: undefined,
            }));
          }}
          placeholder="Enter your country"
          placeholderTextColor="#84958b"
          autoCapitalize="words"
          maxLength={100}
          accessibilityLabel="Country"
        />

        {errors.country && (
          <Text style={styles.errorText}>{errors.country}</Text>
        )}

        <Text style={styles.requiredText}>* Required fields</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Club Venues (optional)</Text>
        <Text style={styles.noticeText}>Add shared home grounds for your teams.</Text>
        {venueDrafts.map((draft, index) => (
          <View key={index}>
            <Text style={styles.label}>Venue {index + 1}</Text>
            <VenueFields value={draft} onChange={(value) => setVenueDrafts(old => old.map((item, i) => i === index ? value : item))} />
            <ActionButton label="Remove Venue" variant="neutral" onPress={() => setVenueDrafts(old => old.filter((_, i) => i !== index))} />
          </View>
        ))}
        <ActionButton label="+ Add Home Venue" onPress={() => setVenueDrafts(old => [...old, emptyVenue()])} />
      </View>
      {/* Display unexpected registration errors. */}
      {registrationError !== "" && (
        <Text style={styles.errorText}>{registrationError}</Text>
      )}

      <ActionButton label="Create Club" onPress={handleCreateClub} />

      <Text style={styles.footer}>MatchVote Development Version</Text>
    </ScrollView>
  );
}

// Screen styling.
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
    marginBottom: 30,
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

  clubId: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#4ade80",
    marginBottom: 15,
  },

  notice: {
    backgroundColor: "#263b2e",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
  },

  noticeText: {
    color: "#b5c7bb",
    fontSize: 14,
    lineHeight: 21,
  },

  footer: {
    color: "#84958b",
    fontSize: 12,
    textAlign: "center",
    marginTop: 35,
  },
});