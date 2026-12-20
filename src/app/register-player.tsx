// ==========================================
// MATCHVOTE PLAYER REGISTRATION SCREEN
// ==========================================

import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";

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
import { usePlayers } from "../context/PlayerContext";
import { useAppTheme } from "../hooks/useAppTheme";

import { capitaliseWords, formatDateInput } from "../lib/formatting";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

import {
  getPlayerFullName,
  hasPlayerValidationErrors,
  isValidRegistrationNumber,
  normaliseRegistrationNumber,
  validatePlayerInput,
  validatePlayerMembershipInput,
} from "../lib/players";

import type {
  CreatePlayerInput,
  PlayerIdentity,
  PlayerMembership,
  PlayerPosition,
  PlayerValidationErrors,
  TeamPlayer,
} from "../types";

// ==========================================
// AVAILABLE PLAYING POSITIONS
// ==========================================

const positions: {
  label: string;
  value: PlayerPosition | null;
}[] = [
  { label: "Not specified", value: null },
  { label: "Goalkeeper", value: "goalkeeper" },
  { label: "Defender", value: "defender" },
  { label: "Midfielder", value: "midfielder" },
  { label: "Forward", value: "forward" },
];

// ==========================================
// CONVERT UK DATE TO DATABASE FORMAT
// ==========================================

// Converts DD/MM/YYYY into YYYY-MM-DD.

function convertDateOfBirth(value: string): string | null {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const match = trimmedValue.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (!match) {
    return "invalid";
  }

  const [, day, month, year] = match;

  return `${year}-${month}-${day}`;
}

// ==========================================
// REGISTRATION SCREEN
// ==========================================

export default function RegisterPlayerScreen() {
  const router = useRouter();

  const { activeClub, activeTeam } = useClubs();

  const {
    registerPlayer,
    registerExistingPlayer,
    getPlayerByRegistrationNumber,
    playerMemberships,
  } = usePlayers();

  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  // ========================================
  // FORM STATE
  // ========================================

  const [registrationMethod, setRegistrationMethod] = useState<
    "new" | "existing" | null
  >(null);

  // Existing player registration search.

  const [registrationNumberInput, setRegistrationNumberInput] = useState("");

  const [foundPlayer, setFoundPlayer] = useState<PlayerIdentity | null>(null);

  const [lookupError, setLookupError] = useState("");

  const [membershipDetailsOpen, setMembershipDetailsOpen] = useState(false);
  const [membershipShirtNumber, setMembershipShirtNumber] = useState("");
  const [membershipPosition, setMembershipPosition] =
    useState<PlayerPosition | null>(null);
  const [showMembershipPositions, setShowMembershipPositions] = useState(false);
  const [confirmMembershipDiscard, setConfirmMembershipDiscard] =
    useState(false);

  const submissionLock = useRef(false);
  const [submittedMembership, setSubmittedMembership] =
    useState<PlayerMembership | null>(null);
  const [membershipSubmissionError, setMembershipSubmissionError] =
    useState("");

  const savedMembership = submittedMembership
    ? playerMemberships.find((item) => item.id === submittedMembership.id)
    : undefined;

  const hasMembershipChanges =
    membershipShirtNumber !== "" || membershipPosition !== null;

  let membershipDetailsError = "";
  try {
    if (
      membershipShirtNumber.trim() !== "" &&
      !/^\d+$/.test(membershipShirtNumber.trim())
    ) {
      throw new Error("Enter a whole shirt number between 1 and 99.");
    }
    validatePlayerMembershipInput({
      shirtNumber:
        membershipShirtNumber.trim() === ""
          ? null
          : Number(membershipShirtNumber),
      preferredPosition: membershipPosition,
    });
  } catch (error) {
    membershipDetailsError =
      error instanceof Error ? error.message : "Invalid membership details.";
  }

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [shirtNumber, setShirtNumber] = useState("");

  const [preferredPosition, setPreferredPosition] =
    useState<PlayerPosition | null>(null);

  const [dateOfBirth, setDateOfBirth] = useState("");

  const [showPositions, setShowPositions] = useState(false);

  const [errors, setErrors] = useState<PlayerValidationErrors>({});

  const [errorMessage, setErrorMessage] = useState("");

  const [registeredPlayer, setRegisteredPlayer] = useState<TeamPlayer | null>(
    null,
  );

  // Registration number clipboard feedback.

  const [copyMessage, setCopyMessage] = useState("");

  const [confirmDiscard, setConfirmDiscard] = useState<
    "players" | "methods" | false
  >(false);

  // Check whether information has been entered.
  const hasChanges =
    firstName.trim() !== "" ||
    lastName.trim() !== "" ||
    shirtNumber.trim() !== "" ||
    preferredPosition !== null ||
    dateOfBirth.trim() !== "";

  // ========================================
  // RESET REGISTRATION FORM
  // ========================================

  function resetForm() {
    setFirstName("");
    setLastName("");
    setShirtNumber("");
    setPreferredPosition(null);
    setDateOfBirth("");
    setErrors({});
    setErrorMessage("");
    setShowPositions(false);
    setRegisteredPlayer(null);
    setCopyMessage("");
    setConfirmDiscard(false);
  }

  // ========================================
  // REGISTER PLAYER
  // ========================================

  // ========================================
  // EXISTING PLAYER REGISTRATION LOOKUP
  // ========================================

  function resetMembershipDetails() {
    submissionLock.current = false;
    setSubmittedMembership(null);
    setMembershipSubmissionError("");
    setMembershipShirtNumber("");
    setMembershipPosition(null);
    setShowMembershipPositions(false);
    setConfirmMembershipDiscard(false);
  }

  function closeMembershipDetails() {
    resetMembershipDetails();
    setMembershipDetailsOpen(false);
  }

  function resetExistingPlayerSearch() {
    resetMembershipDetails();
    setRegistrationNumberInput("");
    setFoundPlayer(null);
    setLookupError("");
    setMembershipDetailsOpen(false);
  }

  function handleFindExistingPlayer() {
    setFoundPlayer(null);
    setLookupError("");

    if (!registrationNumberInput.trim()) {
      setLookupError("Enter the player's registration number.");
      return;
    }

    const normalisedNumber = normaliseRegistrationNumber(
      registrationNumberInput,
    );

    if (!isValidRegistrationNumber(normalisedNumber)) {
      setLookupError("Enter a valid MatchVote registration number.");
      return;
    }

    setRegistrationNumberInput(normalisedNumber);

    const matchingPlayer = getPlayerByRegistrationNumber(normalisedNumber);

    if (!matchingPlayer) {
      setLookupError("No player was found with this registration number.");
      return;
    }

    setFoundPlayer(matchingPlayer);
  }

  function handleSubmitMembership() {
    if (
      submissionLock.current ||
      membershipDetailsError ||
      !foundPlayer ||
      !activeTeam
    ) {
      return;
    }

    submissionLock.current = true;
    setMembershipSubmissionError("");
    try {
      const membership = registerExistingPlayer(
        {
          playerId: foundPlayer.id,
          teamId: activeTeam.id,
          season: activeTeam.season,
          shirtNumber:
            membershipShirtNumber.trim() === ""
              ? null
              : Number(membershipShirtNumber),
          preferredPosition: membershipPosition,
        },
        "demo-user",
      );
      setSubmittedMembership(membership);
    } catch (error) {
      submissionLock.current = false;
      setMembershipSubmissionError(
        error instanceof Error
          ? error.message
          : "Unable to submit membership request.",
      );
    }
  }

  function handleRegisterPlayer() {
    if (!activeTeam) {
      setErrorMessage("No active team selected.");
      return;
    }

    setErrorMessage("");
    setConfirmDiscard(false);

    const input: CreatePlayerInput = {
      teamId: activeTeam.id,
      firstName,
      lastName,

      shirtNumber: shirtNumber.trim() === "" ? null : Number(shirtNumber),

      preferredPosition,

      dateOfBirth: convertDateOfBirth(dateOfBirth),
    };

    // Validate the information entered.
    const validationErrors = validatePlayerInput(input);

    // Require a conventional whole-number shirt entry.
    if (shirtNumber.trim() !== "" && !/^\d+$/.test(shirtNumber.trim())) {
      validationErrors.shirtNumber = "Enter a whole number between 1 and 99.";
    }

    // Provide a UK-specific date format message.
    if (input.dateOfBirth === "invalid") {
      validationErrors.dateOfBirth = "Enter the date as DD/MM/YYYY.";
    }

    setErrors(validationErrors);

    if (hasPlayerValidationErrors(validationErrors)) {
      return;
    }

    try {
      // Temporary creator reference.
      // Replaced by authenticated user ID later.
      const newPlayer = registerPlayer(input, "demo-user");

      setRegisteredPlayer(newPlayer);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to register this player.",
      );
    }
  }

  // ========================================
  // RETURN TO TEAM DASHBOARD
  // ========================================

  // ========================================
  // COPY PLAYER REGISTRATION NUMBER
  // ========================================

  async function handleCopyRegistrationNumber(): Promise<void> {
    if (!registeredPlayer) {
      return;
    }

    setCopyMessage("");

    try {
      const copied = await Clipboard.setStringAsync(
        registeredPlayer.registrationNumber,
      );

      if (!copied) {
        throw new Error("Clipboard unavailable.");
      }

      setCopyMessage("Registration number copied successfully.");
    } catch {
      setCopyMessage(
        "Unable to copy. Please select and copy the number manually.",
      );
    }
  }
  function handleReturn() {
    if (hasChanges && !registeredPlayer) {
      setConfirmDiscard("players");
      return;
    }

    router.dismissTo("/manage-players");
  }

  function handleBackToMethods() {
    if (hasChanges && !registeredPlayer) {
      setConfirmDiscard("methods");
      return;
    }

    resetForm();
    setRegistrationMethod(null);
  }

  // ========================================
  // NO ACTIVE TEAM
  // ========================================

  if (!activeTeam) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <View style={styles.card}>
          <Text style={styles.heading}>No Team Selected</Text>

          <Text style={styles.description}>
            Select an active team before registering a player.
          </Text>

          <ActionButton
            label="Return to Club Dashboard"
            onPress={() => router.dismissTo("/club-dashboard")}
            variant="neutral"
          />
        </View>
      </ScrollView>
    );
  }

  // ========================================
  // SUCCESSFUL REGISTRATION SCREEN
  // ========================================

  if (registeredPlayer) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <View style={styles.header}>
          <ClubLogo clubId={clubId} clubName={activeClub?.name} size={85} />

          <Text style={styles.heading}>Player Registered</Text>

          <Text style={styles.description}>
            {activeTeam.ageGroup} {activeTeam.name}
          </Text>
        </View>

        <View style={styles.successCard}>
          <Text style={styles.successIcon}>✓</Text>

          <Text style={styles.successTitle}>Registration Successful</Text>

          <Text style={styles.playerName}>
            {getPlayerFullName(registeredPlayer)}
          </Text>

          <Text style={styles.description}>
            This player has been added to your team.
          </Text>

          <View style={styles.separator} />

          <Text style={styles.label}>
            Permanent MatchVote Registration Number
          </Text>

          <Text style={styles.playerReference} selectable>
            {registeredPlayer.registrationNumber}
          </Text>

          <ActionButton
            label="Copy Registration Number"
            onPress={handleCopyRegistrationNumber}
            variant="neutral"
            clubId={clubId}
          />

          {copyMessage !== "" && (
            <Text style={styles.helpText}>{copyMessage}</Text>
          )}

          <Text style={styles.helpText}>
            This registration number belongs to the player throughout their
            MatchVote history, regardless of which team or club they represent.
          </Text>

          <Text style={styles.helpText}>
            Keep this number for future registrations. Additional team
            memberships will require appropriate approval.
          </Text>
        </View>

        <ActionButton
          label="Register Another Player"
          onPress={() => {
            resetForm();
            setRegistrationMethod(null);
          }}
          variant="primary"
          clubId={clubId}
        />

        <ActionButton
          label="Return to Team Dashboard"
          onPress={() => router.dismissTo("/manage-players")}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ========================================
  // REGISTRATION METHOD SELECTION
  // ========================================

  if (registrationMethod === null) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <View style={styles.header}>
          <ClubLogo clubId={clubId} clubName={activeClub?.name} size={85} />
          <Text style={styles.heading}>Register a Player</Text>
          <Text style={styles.teamName}>
            {activeTeam.ageGroup} {activeTeam.name}
          </Text>
          <Text style={styles.description}>Season {activeTeam.season}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Registration Method</Text>
          <Text style={styles.description}>
            Choose whether the player is new to MatchVote or already has a
            permanent registration number.
          </Text>
          <View style={styles.buttonContainer}>
            <ActionButton
              label="Register New Player"
              onPress={() => setRegistrationMethod("new")}
              variant="primary"
              clubId={clubId}
            />
            <Text style={styles.helpText}>
              For players who do not already have a MatchVote registration
              number.
            </Text>
            <ActionButton
              label="Register Existing Player"
              onPress={() => setRegistrationMethod("existing")}
              variant="neutral"
              clubId={clubId}
            />
            <Text style={styles.helpText}>
              For players who already have a permanent MatchVote registration
              number.
            </Text>
          </View>
        </View>

        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>Permanent Player Identity</Text>
          <Text style={styles.helpText}>
            Each player should only have one permanent MatchVote registration
            number, regardless of how many teams or clubs they represent.
          </Text>
        </View>

        <ActionButton
          label="Return to Players"
          onPress={handleReturn}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ========================================
  // EXISTING PLAYER REGISTRATION
  // ========================================

  if (registrationMethod === "existing") {
    // Check blocking memberships, excluding withdrawn request history.
    const existingMembership = foundPlayer
      ? playerMemberships.find(
          (membership) =>
            membership.playerId === foundPlayer.id &&
            membership.teamId === activeTeam.id &&
            membership.season === activeTeam.season &&
            membership.status !== "withdrawn",
        )
      : undefined;

    const membershipStatus = existingMembership?.status;
    const canRequestMembership =
      foundPlayer !== null &&
      !existingMembership &&
      activeTeam.status === "active";

    if (submittedMembership && foundPlayer) {
      const confirmed =
        savedMembership?.status === "pending" &&
        savedMembership.playerId === foundPlayer.id &&
        savedMembership.teamId === activeTeam.id &&
        savedMembership.season === activeTeam.season;

      return (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.container}
        >
          <View style={styles.header}>
            <ClubLogo clubId={clubId} clubName={activeClub?.name} size={85} />
            <Text style={styles.heading}>Membership Request</Text>
          </View>
          <View style={confirmed ? styles.successCard : styles.warningCard}>
            {confirmed && <Text style={styles.successIcon}>✓</Text>}
            <Text style={confirmed ? styles.successTitle : styles.sectionTitle}>
              {confirmed
                ? "Membership Request Submitted"
                : "Submission Not Confirmed"}
            </Text>
            <Text style={styles.playerName}>
              {getPlayerFullName(foundPlayer)}
            </Text>
            <Text style={styles.playerReference} selectable>
              {foundPlayer.registrationNumber}
            </Text>
            <Text style={styles.description}>
              {confirmed
                ? "Your membership request is recorded in this development session and is awaiting approval."
                : "The pending membership has not been confirmed. Return to player search to check its status before trying again."}
            </Text>
          </View>
          {confirmed && savedMembership && (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Membership Summary</Text>
                <Text style={styles.label}>Team</Text>
                <Text style={styles.dropdownText}>
                  {activeTeam.ageGroup} {activeTeam.name}
                </Text>
                <Text style={styles.label}>Season</Text>
                <Text style={styles.dropdownText}>
                  {savedMembership.season}
                </Text>
                <Text style={styles.label}>Shirt number</Text>
                <Text style={styles.dropdownText}>
                  {savedMembership.shirtNumber ?? "Not specified"}
                </Text>
                <Text style={styles.label}>Preferred position</Text>
                <Text style={styles.dropdownText}>
                  {positions.find(
                    (position) =>
                      position.value === savedMembership.preferredPosition,
                  )?.label ?? "Not specified"}
                </Text>
                <Text style={styles.label}>Status</Text>
                <Text style={[styles.dropdownText, { color: theme.warning }]}>
                  Pending Approval
                </Text>
              </View>
              <View style={styles.noticeCard}>
                <Text style={styles.noticeTitle}>What happens next?</Text>
                <Text style={styles.helpText}>
                  The membership must be approved before this player can become
                  an active member of your team.
                </Text>
                <Text style={styles.helpText}>
                  The player's permanent registration number and existing team
                  memberships remain unchanged.
                </Text>
                <Text style={styles.helpText}>
                  Requests are stored temporarily in memory during development.
                </Text>
              </View>
              <ActionButton
                label="Register Another Player"
                onPress={() => {
                  resetExistingPlayerSearch();
                  resetForm();
                  setRegistrationMethod(null);
                }}
                variant="primary"
                clubId={clubId}
              />
            </>
          )}
          <ActionButton
            label="Back to Player Search"
            onPress={closeMembershipDetails}
            variant="neutral"
          />
          <ActionButton
            label="Return to Players"
            onPress={() => router.dismissTo("/manage-players")}
            variant="neutral"
          />
        </ScrollView>
      );
    }

    if (membershipDetailsOpen && canRequestMembership && foundPlayer) {
      return (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <ClubLogo clubId={clubId} clubName={activeClub?.name} size={85} />

            <Text style={styles.heading}>Membership Details</Text>

            <Text style={styles.teamName}>
              {activeTeam.ageGroup} {activeTeam.name}
            </Text>

            <Text style={styles.description}>Season {activeTeam.season}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Selected Player</Text>

            <Text style={styles.playerName}>
              {getPlayerFullName(foundPlayer)}
            </Text>

            <Text style={styles.playerReference} selectable>
              {foundPlayer.registrationNumber}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Team Membership Information</Text>
            <Text style={styles.description}>
              These details apply only to the selected team.
            </Text>
            <Text style={styles.label}>Shirt number (optional)</Text>
            <TextInput
              accessibilityLabel="Membership shirt number"
              style={[
                styles.input,
                membershipDetailsError !== "" && styles.inputError,
              ]}
              value={membershipShirtNumber}
              onChangeText={setMembershipShirtNumber}
              placeholder="Enter shirt number"
              placeholderTextColor={theme.placeholder}
              keyboardType="number-pad"
              maxLength={3}
            />
            {membershipDetailsError !== "" && (
              <Text style={styles.errorText}>{membershipDetailsError}</Text>
            )}
            <Text style={styles.label}>Preferred position (optional)</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Select membership position"
              accessibilityState={{ expanded: showMembershipPositions }}
              onPress={() =>
                setShowMembershipPositions((previous) => !previous)
              }
              style={styles.dropdown}
            >
              <Text style={styles.dropdownText}>
                {
                  positions.find(
                    (position) => position.value === membershipPosition,
                  )?.label
                }
              </Text>
              <Text style={styles.dropdownArrow}>
                {showMembershipPositions ? "▲" : "▼"}
              </Text>
            </Pressable>
            {showMembershipPositions && (
              <View style={styles.dropdownOptions}>
                {positions.map((position) => (
                  <Pressable
                    key={position.value ?? "none"}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: membershipPosition === position.value,
                    }}
                    onPress={() => {
                      setMembershipPosition(position.value);
                      setShowMembershipPositions(false);
                    }}
                    style={[
                      styles.dropdownOption,
                      membershipPosition === position.value &&
                        styles.selectedOption,
                    ]}
                  >
                    <Text style={styles.dropdownText}>{position.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {membershipSubmissionError !== "" && (
              <Text style={styles.errorText}>{membershipSubmissionError}</Text>
            )}
            <View style={styles.buttonContainer}>
              <ActionButton
                label="Submit Membership Request"
                onPress={handleSubmitMembership}
                variant="primary"
                clubId={clubId}
                disabled={
                  membershipDetailsError !== "" || confirmMembershipDiscard
                }
              />
              <ActionButton
                label="Clear Form"
                onPress={resetMembershipDetails}
                variant="neutral"
                disabled={!hasMembershipChanges}
              />
            </View>
          </View>
          <View style={styles.noticeCard}>
            <Text style={styles.noticeTitle}>Membership Approval</Text>
            <Text style={styles.helpText}>
              Additional team memberships require approval before the player
              becomes an active squad member.
            </Text>
            <Text style={styles.helpText}>
              Requests are stored temporarily in memory during development.
            </Text>
          </View>
          {confirmMembershipDiscard && (
            <View style={styles.warningCard}>
              <Text style={styles.sectionTitle}>
                Discard membership details?
              </Text>
              <Text style={styles.description}>
                Any membership information entered will be lost.
              </Text>
              <ActionButton
                label="Discard and Return to Player Search"
                onPress={closeMembershipDetails}
                variant="danger"
              />
              <ActionButton
                label="Continue Editing"
                onPress={() => setConfirmMembershipDiscard(false)}
                variant="neutral"
              />
            </View>
          )}
          <ActionButton
            label="Back to Player Search"
            onPress={() => {
              if (hasMembershipChanges) {
                setConfirmMembershipDiscard(true);
              } else {
                closeMembershipDetails();
              }
            }}
            variant="neutral"
          />
        </ScrollView>
      );
    }

    const membershipTitle =
      activeTeam.status !== "active"
        ? "Team Unavailable"
        : membershipStatus === "active"
          ? "Already Registered"
          : membershipStatus === "pending"
            ? "Approval Already Pending"
            : membershipStatus === "archived"
              ? "Archived Membership"
              : membershipStatus === "rejected"
                ? "Previously Rejected Membership"
                : existingMembership
                  ? "Existing Membership"
                  : "Eligible to Request Membership";

    const membershipMessage =
      activeTeam.status !== "active"
        ? "Membership requests cannot be made for an archived team."
        : membershipStatus === "active"
          ? "This player already belongs to the selected team and season."
          : membershipStatus === "pending"
            ? "A membership request already exists for this team and season."
            : existingMembership
              ? "The existing membership must be addressed before proceeding. A duplicate cannot be created."
              : "No existing membership was found for this team and season. Additional membership requires appropriate approval.";

    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <ClubLogo clubId={clubId} clubName={activeClub?.name} size={85} />

          <Text style={styles.heading}>Register Existing Player</Text>

          <Text style={styles.teamName}>
            {activeTeam.ageGroup} {activeTeam.name}
          </Text>

          <Text style={styles.description}>Season {activeTeam.season}</Text>
        </View>

        {/* REGISTRATION NUMBER LOOKUP */}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Find Existing Player</Text>

          <Text style={styles.description}>
            Enter the player's permanent MatchVote registration number.
          </Text>

          <Text style={styles.label}>MatchVote registration number *</Text>

          <TextInput
            accessibilityLabel="MatchVote registration number"
            style={[styles.input, lookupError !== "" && styles.inputError]}
            value={registrationNumberInput}
            onChangeText={(value) => {
              const uppercaseValue = value.toUpperCase();

              const formattedValue = uppercaseValue.replace(
                /^MVP([^-])/,
                "MVP-$1",
              );

              setRegistrationNumberInput(formattedValue);
              setFoundPlayer(null);
              setLookupError("");
            }}
            placeholder="MVP-XXXXXX"
            placeholderTextColor={theme.placeholder}
            autoCapitalize="characters"
            autoCorrect={false}
          />

          {lookupError !== "" && (
            <Text style={styles.errorText}>{lookupError}</Text>
          )}

          <Text style={styles.helpText}>
            You can enter the registration number with or without the MVP
            prefix.
          </Text>

          <View style={styles.buttonContainer}>
            <ActionButton
              label="Find Player"
              onPress={handleFindExistingPlayer}
              variant="primary"
              clubId={clubId}
            />

            <ActionButton
              label="Clear Search"
              onPress={resetExistingPlayerSearch}
              variant="neutral"
              disabled={
                registrationNumberInput === "" &&
                foundPlayer === null &&
                lookupError === ""
              }
            />
          </View>
        </View>

        {/* MATCHING GLOBAL PLAYER IDENTITY */}

        {foundPlayer && (
          <View style={styles.successCard}>
            <Text style={styles.successIcon}>✓</Text>

            <Text style={styles.successTitle}>Player Found</Text>

            <Text style={styles.playerName}>
              {getPlayerFullName(foundPlayer)}
            </Text>

            <Text style={styles.playerReference} selectable>
              {foundPlayer.registrationNumber}
            </Text>

            <Text style={styles.description}>
              An existing MatchVote player identity has been found.
            </Text>

            <View style={styles.separator} />

            <View
              style={
                canRequestMembership ? styles.noticeCard : styles.warningCard
              }
            >
              <Text style={styles.sectionTitle}>{membershipTitle}</Text>
              <Text style={styles.description}>{membershipMessage}</Text>
              {canRequestMembership && (
                <View style={styles.buttonContainer}>
                  <ActionButton
                    label="Continue Registration"
                    onPress={() => {
                      resetMembershipDetails();
                      setMembershipDetailsOpen(true);
                    }}
                    variant="primary"
                    clubId={clubId}
                  />
                </View>
              )}
            </View>

            <Text style={styles.helpText}>
              No additional membership has been created by this search.
            </Text>
          </View>
        )}

        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>Permanent Player Identity</Text>

          <Text style={styles.helpText}>
            Existing players retain their original MatchVote registration number
            when joining another team or club. Additional memberships require
            appropriate approval.
          </Text>
        </View>

        <ActionButton
          label="Back to Registration Methods"
          onPress={() => {
            resetExistingPlayerSearch();
            setRegistrationMethod(null);
          }}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  // ========================================
  // PLAYER REGISTRATION FORM
  // ========================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* TEAM HEADER */}

      <View style={styles.header}>
        <ClubLogo clubId={clubId} clubName={activeClub?.name} size={85} />

        <Text style={styles.heading}>Register a Player</Text>

        <Text style={styles.teamName}>
          {activeTeam.ageGroup} {activeTeam.name}
        </Text>

        <Text style={styles.description}>Season {activeTeam.season}</Text>
      </View>

      {/* PLAYER INFORMATION */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Player Information</Text>

        <Text style={styles.description}>
          Enter the player's details below. Fields marked with * are required.
        </Text>

        {/* FIRST NAME */}

        <Text style={styles.label}>First name *</Text>

        <TextInput
          accessibilityLabel="First name"
          style={[styles.input, errors.firstName && styles.inputError]}
          value={firstName}
          onChangeText={(value) => {
            setFirstName(capitaliseWords(value));
            setErrors((previous) => ({
              ...previous,
              firstName: undefined,
            }));
          }}
          placeholder="Enter first name"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="words"
          maxLength={50}
        />

        {errors.firstName && (
          <Text style={styles.errorText}>{errors.firstName}</Text>
        )}

        {/* LAST NAME */}

        <Text style={styles.label}>Last name *</Text>

        <TextInput
          accessibilityLabel="Last name"
          style={[styles.input, errors.lastName && styles.inputError]}
          value={lastName}
          onChangeText={(value) => {
            setLastName(capitaliseWords(value));
            setErrors((previous) => ({
              ...previous,
              lastName: undefined,
            }));
          }}
          placeholder="Enter last name"
          placeholderTextColor={theme.placeholder}
          autoCapitalize="words"
          maxLength={50}
        />

        {errors.lastName && (
          <Text style={styles.errorText}>{errors.lastName}</Text>
        )}

        {/* SHIRT NUMBER */}

        <Text style={styles.label}>Shirt number (optional)</Text>

        <TextInput
          accessibilityLabel="Shirt number"
          style={[styles.input, errors.shirtNumber && styles.inputError]}
          value={shirtNumber}
          onChangeText={(value) => {
            setShirtNumber(value);
            setErrors((previous) => ({
              ...previous,
              shirtNumber: undefined,
            }));
          }}
          placeholder="Enter shirt number"
          placeholderTextColor={theme.placeholder}
          keyboardType="number-pad"
          maxLength={3}
        />

        {errors.shirtNumber && (
          <Text style={styles.errorText}>{errors.shirtNumber}</Text>
        )}

        {/* PREFERRED POSITION */}

        <Text style={styles.label}>Preferred position (optional)</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Select preferred position"
          accessibilityState={{
            expanded: showPositions,
          }}
          onPress={() => setShowPositions((previous) => !previous)}
          style={styles.dropdown}
        >
          <Text style={styles.dropdownText}>
            {positions.find((position) => position.value === preferredPosition)
              ?.label ?? "Select position"}
          </Text>

          <Text style={styles.dropdownArrow}>{showPositions ? "▲" : "▼"}</Text>
        </Pressable>

        {showPositions && (
          <View style={styles.dropdownOptions}>
            {positions.map((position) => (
              <Pressable
                key={position.value ?? "none"}
                accessibilityRole="button"
                accessibilityState={{
                  selected: preferredPosition === position.value,
                }}
                onPress={() => {
                  setPreferredPosition(position.value);
                  setShowPositions(false);
                  setErrors((previous) => ({
                    ...previous,
                    preferredPosition: undefined,
                  }));
                }}
                style={[
                  styles.dropdownOption,
                  preferredPosition === position.value && styles.selectedOption,
                ]}
              >
                <Text style={styles.dropdownText}>{position.label}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {errors.preferredPosition && (
          <Text style={styles.errorText}>{errors.preferredPosition}</Text>
        )}

        {/* DATE OF BIRTH */}

        <Text style={styles.label}>Date of birth (optional)</Text>

        <TextInput
          accessibilityLabel="Date of birth"
          style={[styles.input, errors.dateOfBirth && styles.inputError]}
          value={dateOfBirth}
          onChangeText={(value) => {
            setDateOfBirth(formatDateInput(value));
            setErrors((previous) => ({
              ...previous,
              dateOfBirth: undefined,
            }));
          }}
          placeholder="DD/MM/YYYY"
          placeholderTextColor={theme.placeholder}
          maxLength={10}
          autoCorrect={false}
        />

        {errors.dateOfBirth && (
          <Text style={styles.errorText}>{errors.dateOfBirth}</Text>
        )}

        <Text style={styles.helpText}>
          Only collect a date of birth when needed. Use fictional information
          during testing.
        </Text>

        {/* GENERAL VALIDATION ERRORS */}

        {errors.teamId && <Text style={styles.errorText}>{errors.teamId}</Text>}

        {errorMessage !== "" && (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        {/* REGISTRATION BUTTON */}

        <View style={styles.buttonContainer}>
          <ActionButton
            label="Register Player"
            onPress={handleRegisterPlayer}
            variant="primary"
            clubId={clubId}
          />

          <ActionButton
            label="Clear Form"
            onPress={resetForm}
            variant="neutral"
            disabled={!hasChanges}
          />
        </View>
      </View>

      {/* UNSAVED CHANGES CONFIRMATION */}

      {confirmDiscard && (
        <View style={styles.warningCard}>
          <Text style={styles.sectionTitle}>Discard registration?</Text>

          <Text style={styles.description}>
            Any information entered will be lost.
          </Text>

          <ActionButton
            label={
              confirmDiscard === "methods"
                ? "Discard and Return to Registration Methods"
                : "Discard and Return"
            }
            onPress={() => {
              if (confirmDiscard === "methods") {
                resetForm();
                setRegistrationMethod(null);
                return;
              }

              router.dismissTo("/manage-players");
            }}
            variant="danger"
          />

          <ActionButton
            label="Continue Editing"
            onPress={() => setConfirmDiscard(false)}
            variant="neutral"
          />
        </View>
      )}

      {/* RETURN BUTTON */}

      <ActionButton
        label="Back to Registration Methods"
        onPress={handleBackToMethods}
        variant="neutral"
      />

      <ActionButton
        label="Return to Players"
        onPress={handleReturn}
        variant="neutral"
      />

      {/* DEVELOPMENT NOTICE */}

      <View style={styles.noticeCard}>
        <Text style={styles.noticeTitle}>Development Mode</Text>

        <Text style={styles.helpText}>
          Player information is currently stored temporarily in memory.
          Permanent storage, authenticated permissions and player profile photos
          will be introduced later.
        </Text>
      </View>
    </ScrollView>
  );
}

// ==========================================
// SCREEN STYLING
// ==========================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },

    container: {
      width: "100%",
      maxWidth: layout.screenMaxWidth,
      alignSelf: "center",
      padding: spacing.lg,
      paddingBottom: spacing.xxxl,
      gap: spacing.md,
    },

    header: {
      alignItems: "center",
      paddingVertical: spacing.xl,
      gap: spacing.sm,
    },

    heading: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },

    teamName: {
      fontSize: fontSize.lg,
      fontWeight: "600",
      color: theme.primary,
      textAlign: "center",
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 22,
      textAlign: "center",
      marginBottom: spacing.sm,
    },

    card: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: theme.border,
      padding: spacing.xl,
    },

    sectionTitle: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.sm,
    },

    label: {
      fontSize: fontSize.sm,
      fontWeight: "600",
      color: theme.text,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },

    input: {
      minHeight: layout.buttonMinHeight,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      backgroundColor: theme.surfaceSecondary,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      fontSize: fontSize.md,
      color: theme.text,
    },

    inputError: {
      borderColor: theme.danger,
    },

    errorText: {
      fontSize: fontSize.sm,
      color: theme.danger,
      marginTop: spacing.xs,
      lineHeight: 20,
    },

    helpText: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      lineHeight: 20,
      marginTop: spacing.sm,
    },

    dropdown: {
      minHeight: layout.buttonMinHeight,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.surfaceSecondary,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      padding: spacing.md,
    },

    dropdownText: {
      fontSize: fontSize.md,
      color: theme.text,
    },

    dropdownArrow: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
    },

    dropdownOptions: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      marginTop: spacing.xs,
      overflow: "hidden",
    },

    dropdownOption: {
      padding: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },

    selectedOption: {
      backgroundColor: theme.surfaceSecondary,
    },

    buttonContainer: {
      marginTop: spacing.xl,
      gap: spacing.sm,
    },

    errorCard: {
      backgroundColor: theme.dangerBackground,
      borderRadius: radius.md,
      padding: spacing.md,
      marginTop: spacing.md,
    },

    warningCard: {
      backgroundColor: theme.warningBackground,
      borderWidth: 1,
      borderColor: theme.warning,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },

    successCard: {
      backgroundColor: theme.successBackground,
      borderWidth: 1,
      borderColor: theme.success,
      borderRadius: radius.lg,
      padding: spacing.xl,
      alignItems: "center",
    },

    successIcon: {
      fontSize: fontSize.display,
      fontWeight: "bold",
      color: theme.success,
      marginBottom: spacing.md,
    },

    successTitle: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.success,
      textAlign: "center",
      marginBottom: spacing.md,
    },

    playerName: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
      marginBottom: spacing.sm,
    },

    playerReference: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.text,
      marginBottom: spacing.md,
    },

    separator: {
      width: "100%",
      height: 1,
      backgroundColor: theme.border,
      marginVertical: spacing.md,
    },

    noticeCard: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.md,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: theme.border,
    },

    noticeTitle: {
      fontSize: fontSize.sm,
      fontWeight: "bold",
      color: theme.text,
    },
  });
}
