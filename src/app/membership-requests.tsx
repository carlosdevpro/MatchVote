import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import ActionButton from "../components/ActionButton";
import ClubLogo from "../components/ClubLogo";
import {
  fontSize,
  layout,
  radius,
  spacing,
  type ThemeColours,
} from "../constants/appTheme";
import { useClubs } from "../context/ClubContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";
import { usePlayers } from "../context/PlayerContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { getPlayerFullName } from "../lib/players";

type RequestFilter = "all" | "pending" | "accepted" | "declined" | "withdrawn";
type RequestTarget = { membershipId: string; teamId: string; season: string };
type Feedback = RequestTarget & { message: string; success: boolean };

export default function MembershipRequestsScreen() {
  const router = useRouter();
  const { activeClub, activeTeam } = useClubs();
  const { playerIdentities, playerMemberships, withdrawPlayerMembership } =
    usePlayers();
  const { activePlayerAccount } = usePlayerAccounts();
  const clubId = activeTeam?.clubId ?? undefined;
  const { theme } = useAppTheme(clubId);
  const styles = createStyles(theme);
  const [filter, setFilter] = useState<RequestFilter>("all");
  const [confirmation, setConfirmation] = useState<RequestTarget | null>(null);
  const [processing, setProcessing] = useState<RequestTarget | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const lock = useRef(false);
  const teamId = activeTeam?.id;
  const season = activeTeam?.season;

  useEffect(() => {
    setConfirmation(null);
    setFeedback(null);
    setFilter("all");
  }, [teamId, season, activePlayerAccount?.id]);

  useEffect(() => {
    if (!processing) return;
    const saved = playerMemberships.find(
      (item) =>
        item.id === processing.membershipId &&
        item.teamId === processing.teamId &&
        item.season === processing.season &&
        item.origin === "request",
    );
    const success = saved?.status === "withdrawn";
    if (
      teamId === processing.teamId &&
      season === processing.season &&
      !activePlayerAccount
    ) {
      setFeedback({
        ...processing,
        success,
        message: success
          ? "The request has been withdrawn. Existing memberships remain unchanged. A fresh request may be submitted."
          : "Withdrawal could not be confirmed. Review the request before trying again.",
      });
    }
    setProcessing(null);
    lock.current = false;
  }, [processing, playerMemberships, teamId, season, activePlayerAccount]);

  function confirmWithdrawal() {
    if (lock.current || !confirmation || !activeTeam || activePlayerAccount)
      return;
    const target = confirmation;
    if (
      target.teamId !== activeTeam.id ||
      target.season !== activeTeam.season
    ) {
      setConfirmation(null);
      return;
    }
    lock.current = true;
    setFeedback(null);
    try {
      withdrawPlayerMembership(target.membershipId);
      setProcessing(target);
      setConfirmation(null);
    } catch (error) {
      lock.current = false;
      setProcessing(null);
      setConfirmation(null);
      setFeedback({
        ...target,
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to withdraw the request.",
      });
    }
  }

  if (!activeTeam || activePlayerAccount) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>
          {activePlayerAccount
            ? "Club Administration Required"
            : "No Team Selected"}
        </Text>
        <Text style={styles.subtitle}>
          Select a team in Club Administration to view membership requests.
        </Text>
        <ActionButton
          label={
            activePlayerAccount
              ? "Return to Welcome"
              : "Return to Club Dashboard"
          }
          onPress={() =>
            activePlayerAccount
              ? router.dismissTo("/")
              : router.dismissTo("/club-dashboard")
          }
          variant="neutral"
        />
      </ScrollView>
    );
  }

  const requests = playerMemberships.filter(
    (membership) =>
      membership.teamId === activeTeam.id &&
      membership.season === activeTeam.season &&
      membership.origin === "request",
  );
  const pending = requests.filter((item) => item.status === "pending");
  const accepted = requests.filter(
    (item) =>
      item.status === "active" ||
      (item.status === "archived" && item.joinedAt !== null),
  );
  const declined = requests.filter((item) => item.status === "rejected");
  const withdrawn = requests.filter((item) => item.status === "withdrawn");
  const visibleRequests =
    filter === "pending"
      ? pending
      : filter === "accepted"
        ? accepted
        : filter === "declined"
          ? declined
          : filter === "withdrawn"
            ? withdrawn
            : requests;
  const filters: { key: RequestFilter; label: string }[] = [
    { key: "all", label: `All (${requests.length})` },
    { key: "pending", label: `Pending (${pending.length})` },
    { key: "accepted", label: `Accepted (${accepted.length})` },
    { key: "declined", label: `Declined (${declined.length})` },
    { key: "withdrawn", label: `Withdrawn (${withdrawn.length})` },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <ClubLogo clubId={clubId} clubName={activeClub?.name} size={80} />
        <Text style={styles.title}>Outgoing Membership Requests</Text>
        <Text style={styles.teamName}>{activeTeam.name}</Text>
        <Text style={styles.subtitle}>{activeTeam.season}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Request Summary</Text>
        <Text style={styles.subtitle}>
          Pending: {pending.length} · Accepted: {accepted.length} · Declined:{" "}
          {declined.length} · Withdrawn: {withdrawn.length}
        </Text>
        <Text style={styles.subtitle}>
          Only authorised parent or player accounts can accept or decline
          requests. Clubs can withdraw pending requests.
        </Text>
      </View>
      {feedback &&
        feedback.teamId === activeTeam.id &&
        feedback.season === activeTeam.season && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {feedback.success
                ? "Membership Request Withdrawn"
                : "Withdrawal Unsuccessful"}
            </Text>
            <Text style={styles.subtitle}>{feedback.message}</Text>
            <ActionButton
              label="Dismiss"
              onPress={() => setFeedback(null)}
              variant="neutral"
              clubId={clubId}
            />
          </View>
        )}
      <View style={styles.requestCard}>
        {filters.map((item) => (
          <ActionButton
            key={item.key}
            label={item.label}
            onPress={() => {
              setFilter(item.key);
              setConfirmation(null);
            }}
            variant={filter === item.key ? "primary" : "neutral"}
            clubId={clubId}
          />
        ))}
      </View>
      {visibleRequests.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyIcon}>👥</Text>
          <Text style={styles.sectionTitle}>No Matching Requests</Text>
          <Text style={styles.subtitle}>
            Outgoing requests matching this filter will appear here.
          </Text>
        </View>
      ) : (
        visibleRequests.map((membership) => {
          const player = playerIdentities.find(
            (item) => item.id === membership.playerId,
          );
          const playerName = player
            ? getPlayerFullName(player)
            : "Player unavailable";
          const statusLabel =
            membership.status === "pending"
              ? "Pending Approval"
              : membership.status === "active"
                ? "Accepted"
                : membership.status === "rejected"
                  ? "Declined"
                  : membership.status === "withdrawn"
                    ? "Withdrawn"
                    : membership.joinedAt !== null
                      ? "Accepted · Archived"
                      : "Archived";
          const confirming =
            confirmation?.membershipId === membership.id &&
            confirmation.teamId === activeTeam.id &&
            confirmation.season === activeTeam.season;
          return (
            <View key={membership.id} style={styles.requestCard}>
              <Text style={styles.playerName}>{playerName}</Text>
              <Text style={styles.subtitle}>
                {player?.registrationNumber ??
                  "Registration number unavailable"}
              </Text>
              <View style={styles.separator} />
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Season</Text>
                <Text style={styles.detailValue}>{membership.season}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Shirt number</Text>
                <Text style={styles.detailValue}>
                  {membership.shirtNumber ?? "Not specified"}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Preferred position</Text>
                <Text style={styles.detailValue}>
                  {membership.preferredPosition
                    ? membership.preferredPosition.charAt(0).toUpperCase() +
                      membership.preferredPosition.slice(1)
                    : "Not specified"}
                </Text>
              </View>
              <View style={styles.separator} />
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status</Text>
                <Text style={styles.pendingStatus}>{statusLabel}</Text>
              </View>
              {membership.status === "pending" &&
                activeTeam.status === "active" &&
                (confirming ? (
                  <View style={styles.confirmationCard}>
                    <Text style={styles.sectionTitle}>Confirm Withdrawal</Text>
                    <Text style={styles.subtitle}>
                      Withdraw the request for {playerName} to join{" "}
                      {activeTeam.name}? The request will no longer be available
                      for acceptance. Existing memberships will remain
                      unchanged.
                    </Text>
                    <ActionButton
                      label="Confirm Withdrawal"
                      onPress={confirmWithdrawal}
                      disabled={processing !== null}
                      variant="primary"
                      clubId={clubId}
                    />
                    <ActionButton
                      label="Cancel"
                      onPress={() => setConfirmation(null)}
                      disabled={processing !== null}
                      variant="neutral"
                      clubId={clubId}
                    />
                  </View>
                ) : (
                  <ActionButton
                    label="Withdraw Request"
                    onPress={() => {
                      setFeedback(null);
                      setConfirmation({
                        membershipId: membership.id,
                        teamId: activeTeam.id,
                        season: activeTeam.season,
                      });
                    }}
                    disabled={processing !== null}
                    variant="neutral"
                    clubId={clubId}
                  />
                ))}
            </View>
          );
        })
      )}
      <View style={styles.footerSection}>
        <ActionButton
          label="Return to Players"
          onPress={() => router.dismissTo("/manage-players")}
          variant="neutral"
          clubId={clubId}
        />
        <Text style={styles.footer}>MatchVote Development Version</Text>
      </View>
    </ScrollView>
  );
}

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    container: {
      flexGrow: 1,
      width: "100%",
      maxWidth: layout.screenMaxWidth,
      alignSelf: "center",
      padding: spacing.xl,
      paddingBottom: spacing.xxxl,
      gap: spacing.lg,
    },
    header: { alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
    title: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },
    teamName: {
      fontSize: fontSize.lg,
      fontWeight: "600",
      color: theme.text,
      textAlign: "center",
    },
    subtitle: {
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
      padding: spacing.xl,
      alignItems: "center",
      gap: spacing.sm,
    },
    sectionTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },
    requestCard: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },
    playerName: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "center",
    },
    separator: { height: 1, backgroundColor: theme.border },
    detailRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: spacing.md,
    },
    detailLabel: { flex: 1, fontSize: fontSize.sm, color: theme.secondaryText },
    detailValue: {
      flexShrink: 1,
      fontSize: fontSize.sm,
      fontWeight: "600",
      color: theme.text,
      textAlign: "right",
    },
    pendingStatus: {
      flexShrink: 1,
      fontSize: fontSize.sm,
      fontWeight: "bold",
      color: theme.text,
      textAlign: "right",
    },
    confirmationCard: {
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },
    emptyIcon: { fontSize: 42 },
    footerSection: { marginTop: spacing.lg, gap: spacing.lg },
    footer: {
      fontSize: fontSize.xs,
      color: theme.secondaryText,
      textAlign: "center",
    },
  });
}
