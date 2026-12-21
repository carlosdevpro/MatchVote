import { useLiveMatches } from "../context/LiveMatchContext";
import { useFixtures } from "../context/FixtureContext";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { usePlayers } from "../context/PlayerContext";
import { useAppTheme } from "../hooks/useAppTheme";

import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";

export default function PlayerAccountScreen() {
  const router = useRouter();
  const live = useLiveMatches();
  const fixtures = useFixtures();
  const { theme } = useAppTheme();
  const styles = createStyles(theme);

  const [membershipDecision, setMembershipDecision] = useState<{
    accountId: string;
    membershipId: string;
    decision: "accept" | "decline";
  } | null>(null);

  const {
    playerAccounts,
    activePlayerAccount,
    selectPlayerAccount,
    clearPlayerAccount,
    getActiveAccountPlayers,
  } = usePlayerAccounts();

  const {
    playerIdentities,
    playerMemberships,
    approvePlayerMembership,
    rejectPlayerMembership,
  } = usePlayers();
  const { getTeamById } = useClubs();

  const linkedPlayers = getActiveAccountPlayers(playerIdentities);

  const linkedPlayerIds = new Set(linkedPlayers.map((player) => player.id));

  const incomingMembershipRequests = playerMemberships.filter(
    (membership) =>
      membership.status === "pending" &&
      linkedPlayerIds.has(membership.playerId),
  );

  const [decisionError, setDecisionError] = useState("");

  const decisionLock = useRef(false);

  const [processingDecision, setProcessingDecision] = useState<{
    accountId: string;
    membershipId: string;
    expectedStatus: "active" | "rejected";
  } | null>(null);

  const [completedDecision, setCompletedDecision] = useState<{
    accountId: string;
    membershipId: string;
    status: "active" | "rejected";
  } | null>(null);

  useEffect(() => {
    if (!processingDecision) {
      return;
    }

    const savedMembership = playerMemberships.find(
      (item) => item.id === processingDecision.membershipId,
    );

    if (
      savedMembership &&
      savedMembership.status === processingDecision.expectedStatus
    ) {
      setCompletedDecision({
        accountId: processingDecision.accountId,
        membershipId: savedMembership.id,
        status: processingDecision.expectedStatus,
      });
    } else {
      setDecisionError("The membership decision could not be confirmed.");
    }

    setProcessingDecision(null);
    decisionLock.current = false;
  }, [processingDecision, playerMemberships]);
  function handleMembershipDecision() {
    if (decisionLock.current) {
      return;
    }

    setCompletedDecision(null);
    setDecisionError("");

    if (
      !membershipDecision ||
      !activePlayerAccount ||
      membershipDecision.accountId !== activePlayerAccount.id
    ) {
      setDecisionError("Select an authorised account.");
      return;
    }

    const membership = incomingMembershipRequests.find(
      (item) => item.id === membershipDecision.membershipId,
    );

    if (!membership) {
      setDecisionError("This membership request is no longer available.");
      return;
    }

    decisionLock.current = true;

    try {
      if (membershipDecision.decision === "accept") {
        approvePlayerMembership(membership.id);
      } else {
        rejectPlayerMembership(membership.id);
      }

      setProcessingDecision({
        accountId: activePlayerAccount.id,
        membershipId: membership.id,
        expectedStatus:
          membershipDecision.decision === "accept" ? "active" : "rejected",
      });

      setMembershipDecision(null);
    } catch (error) {
      decisionLock.current = false;
      setProcessingDecision(null);
      setDecisionError(
        error instanceof Error
          ? error.message
          : "The membership decision could not be processed.",
      );
    }
  }

  function handleReturn() {
    setCompletedDecision(null);
    setMembershipDecision(null);
    setDecisionError("");
    clearPlayerAccount();
    router.dismissTo("/");
  }

  if (!__DEV__) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Account access unavailable</Text>

        <ActionButton
          label="Return to Welcome"
          onPress={handleReturn}
          variant="neutral"
        />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Parent / Player Account</Text>

      <Text style={styles.description}>
        Select a fictional account for development testing.
      </Text>

      {playerAccounts.map((account) => (
        <View key={account.id} style={styles.card}>
          <Text style={styles.accountName}>
            {account.firstName} {account.lastName}
          </Text>

          <ActionButton
            label={
              activePlayerAccount?.id === account.id
                ? "Account Selected"
                : "Select Account"
            }
            onPress={() => {
              setMembershipDecision(null);
              setDecisionError("");
              setCompletedDecision(null);
              selectPlayerAccount(account.id);
            }}
            disabled={activePlayerAccount?.id === account.id}
            variant="primary"
          />
        </View>
      ))}

      {activePlayerAccount && (
        <View style={styles.card}>
          <Text style={styles.accountName}>Selected Account</Text>

          <Text style={styles.description}>
            {activePlayerAccount.firstName} {activePlayerAccount.lastName}
          </Text>

          <ActionButton
            label="Clear Account Selection"
            onPress={() => {
              setMembershipDecision(null);
              setDecisionError("");
              clearPlayerAccount();
            }}
            variant="neutral"
          />
        </View>
      )}

      {decisionError !== "" && activePlayerAccount && (
        <View style={styles.card}>
          <Text style={styles.description}>{decisionError}</Text>

          <ActionButton
            label="Dismiss"
            onPress={() => setDecisionError("")}
            variant="neutral"
          />
        </View>
      )}

      {completedDecision &&
        activePlayerAccount &&
        completedDecision.accountId === activePlayerAccount.id && (
          <View style={styles.card}>
            <Text style={styles.accountName}>
              {completedDecision.status === "active"
                ? "Membership Accepted"
                : "Membership Declined"}
            </Text>

            <Text style={styles.description}>
              {completedDecision.status === "active"
                ? "The player has successfully joined the requesting team. Existing team memberships remain unchanged."
                : "The membership request has been declined. Existing team memberships remain unchanged."}
            </Text>

            <ActionButton
              label="Dismiss"
              onPress={() => setCompletedDecision(null)}
              variant="neutral"
            />
          </View>
        )}
      {activePlayerAccount && (
        <View style={styles.card}>
          <ActionButton label="Season Voting Leaderboard" variant="neutral" onPress={() => router.push("/voting-leaderboard")} />
          <ActionButton label="End-of-Season Voting" variant="neutral" onPress={() => router.push("/season-award-voting")} />
          <Text style={styles.accountName}>My Fixtures</Text>
          {fixtures.getAvailabilityReminders().filter(r => !live.getAccountMatch(r.fixtureId)).map(r => <View key={r.fixtureId}><Text>Availability reminder: {r.title} — {r.players.join(", ")}</Text><ActionButton label="Respond to Availability" variant="primary" onPress={() => router.push({pathname: "/player-fixtures", params: {fixtureId: r.fixtureId}})} /></View>)}
          {fixtures.getAccountFixtures().filter(fixture => {
            const view = live.getAccountMatch(fixture.id);
            return view?.votingStatus === "open" && !view.hasVoted;
          }).map(fixture => <View key={fixture.id}>
            <Text>Voting open: {fixture.title}</Text>
            <ActionButton label="Vote Now" variant="primary" onPress={() => router.push({ pathname: "/player-fixtures", params: { fixtureId: fixture.id } })} />
          </View>)}
          <ActionButton label="My Fixtures" variant="primary" onPress={() => router.push("/player-fixtures")} />
          <Text style={styles.accountName}>My Calendar & Availability</Text>
          <ActionButton label="View Calendar & Availability" variant="primary"
            onPress={() => router.push("/player-calendar")} />
        </View>
      )}

      {/* INCOMING MEMBERSHIP REQUESTS */}

      {activePlayerAccount && (
        <View style={styles.card}>
          <Text style={styles.accountName}>🔔 Membership Requests</Text>

          <Text style={styles.accountName}>
            {incomingMembershipRequests.length}
          </Text>

          <Text style={styles.description}>
            {incomingMembershipRequests.length === 0
              ? "You have no pending membership requests."
              : "You have membership requests awaiting your decision."}
          </Text>

          {incomingMembershipRequests.map((membership) => {
            const player = linkedPlayers.find(
              (item) => item.id === membership.playerId,
            );

            const team = getTeamById(membership.teamId);

            return (
              <View key={membership.id} style={styles.card}>
                <Text style={styles.accountName}>New Membership Request</Text>

                <Text style={styles.accountName}>
                  {player?.firstName} {player?.lastName}
                </Text>

                <Text style={styles.description}>
                  Registration Number: {player?.registrationNumber}
                </Text>

                <Text style={styles.description}>
                  Requesting Team: {team?.name ?? "Team unavailable"}
                </Text>

                <Text style={styles.description}>
                  Season: {membership.season}
                </Text>

                <Text style={styles.description}>
                  Shirt Number: {membership.shirtNumber ?? "Not specified"}
                </Text>

                <Text style={styles.description}>
                  Position:{" "}
                  {membership.preferredPosition
                    ? membership.preferredPosition.charAt(0).toUpperCase() +
                      membership.preferredPosition.slice(1)
                    : "Not specified"}
                </Text>

                <Text style={styles.description}>Status: Pending Approval</Text>

                {membershipDecision?.membershipId === membership.id &&
                membershipDecision.accountId === activePlayerAccount.id ? (
                  <View style={styles.card}>
                    <Text style={styles.accountName}>
                      {membershipDecision.decision === "accept"
                        ? "Confirm Acceptance"
                        : "Confirm Decline"}
                    </Text>

                    <Text style={styles.description}>
                      {membershipDecision.decision === "accept"
                        ? `Allow ${player?.firstName} to join ${team?.name ?? "the requesting team"}? Existing team memberships will remain unchanged.`
                        : `Decline the request for ${player?.firstName} to join ${team?.name ?? "the requesting team"}?`}
                    </Text>

                    <ActionButton
                      label={
                        membershipDecision.decision === "accept"
                          ? "Confirm Acceptance"
                          : "Confirm Decline"
                      }
                      onPress={handleMembershipDecision}
                      disabled={processingDecision !== null}
                      variant="primary"
                    />

                    <ActionButton
                      label="Cancel"
                      onPress={() => setMembershipDecision(null)}
                      variant="neutral"
                    />
                  </View>
                ) : (
                  <>
                    <ActionButton
                      label="Accept Membership"
                      onPress={() =>
                        setMembershipDecision({
                          accountId: activePlayerAccount.id,
                          membershipId: membership.id,
                          decision: "accept",
                        })
                      }
                      variant="primary"
                    />

                    <ActionButton
                      label="Decline Membership"
                      onPress={() =>
                        setMembershipDecision({
                          accountId: activePlayerAccount.id,
                          membershipId: membership.id,
                          decision: "decline",
                        })
                      }
                      variant="neutral"
                    />
                  </>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* LINKED PLAYERS */}

      {activePlayerAccount && (
        <View style={styles.card}>
          <Text style={styles.accountName}>
            My Players ({linkedPlayers.length})
          </Text>

          {linkedPlayers.length === 0 ? (
            <Text style={styles.description}>
              No authorised players are linked to this account.
            </Text>
          ) : (
            linkedPlayers.map((player) => (
              <View key={player.id} style={styles.card}>
                <Text style={styles.accountName}>
                  {player.firstName} {player.lastName}
                </Text>

                <Text style={styles.description}>
                  Registration Number: {player.registrationNumber}
                </Text>

                <Text style={styles.accountName}>Active Team Memberships</Text>

                {playerMemberships.filter(
                  (membership) =>
                    membership.playerId === player.id &&
                    membership.status === "active",
                ).length === 0 ? (
                  <Text style={styles.description}>
                    No active team memberships.
                  </Text>
                ) : (
                  playerMemberships
                    .filter(
                      (membership) =>
                        membership.playerId === player.id &&
                        membership.status === "active",
                    )
                    .map((membership) => (
                      <View key={membership.id} style={styles.card}>
                        <Text style={styles.accountName}>
                          {getTeamById(membership.teamId)?.name ??
                            "Team unavailable"}
                        </Text>

                        <Text style={styles.description}>
                          Season: {membership.season}
                        </Text>

                        <Text style={styles.description}>
                          Shirt Number:{" "}
                          {membership.shirtNumber ?? "Not specified"}
                        </Text>

                        <Text style={styles.description}>
                          Position:{" "}
                          {membership.preferredPosition
                            ? membership.preferredPosition
                                .charAt(0)
                                .toUpperCase() +
                              membership.preferredPosition.slice(1)
                            : "Not specified"}
                        </Text>

                        <Text style={styles.description}>Status: Active</Text>
                      </View>
                    ))
                )}
              </View>
            ))
          )}
        </View>
      )}

      <Text style={styles.description}>
        Development accounts only. Real authentication and account verification
        are not yet available.
      </Text>

      <ActionButton
        label="Return to Welcome"
        onPress={handleReturn}
        variant="neutral"
      />
    </ScrollView>
  );
}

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
      gap: spacing.lg,
    },

    title: {
      fontSize: fontSize.xl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      textAlign: "center",
      lineHeight: 22,
    },

    card: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },

    accountName: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },
  });
}
