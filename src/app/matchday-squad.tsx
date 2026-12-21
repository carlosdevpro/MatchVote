import { useState } from "react";

import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useClubs } from "../context/ClubContext";
import { useFixtures } from "../context/FixtureContext";
import { useLiveMatches } from "../context/LiveMatchContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";

import { useAppTheme } from "../hooks/useAppTheme";

import type { AvailabilityStatus } from "../types";

const availabilityLabels: Record<AvailabilityStatus, string> = {
  available: "Available",
  unavailable: "Unavailable",
  unsure: "Unsure",
  awaiting_response: "Awaiting response",
};

const availabilityColours: Record<AvailabilityStatus, string> = {
  available: "#15803d",
  unavailable: "#dc2626",
  unsure: "#b45309",
  awaiting_response: "#64748b",
};

export default function MatchdaySquadScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    fixtureId: string;
  }>();

  const fixtureId =
    typeof params.fixtureId === "string" ? params.fixtureId : "";

  const { activeTeam } = useClubs();

  const { activePlayerAccount } = usePlayerAccounts();

  const { getFixtureById, getFixturePlayers } = useFixtures();

  const { getMatchByFixture, prepareMatch, saveMatchSquad } = useLiveMatches();

  const { theme } = useAppTheme(activeTeam?.clubId ?? null);

  const fixture = getFixtureById(fixtureId);

  const match = getMatchByFixture(fixtureId);

  const canManage = Boolean(
    __DEV__ &&
    !activePlayerAccount &&
    activeTeam &&
    activeTeam.status === "active" &&
    fixture &&
    fixture.teamId === activeTeam.id &&
    fixture.season === activeTeam.season,
  );

  const players = canManage && fixture ? getFixturePlayers(fixture.id) : [];

  const [selectedIds, setSelectedIds] = useState<string[]>(
    match?.squad.map((player) => player.membershipId) ?? [],
  );

  const [error, setError] = useState("");

  const [saved, setSaved] = useState(false);

  const locked = match?.status === "completed" || match?.status === "abandoned";

  const canSelect = canManage && !locked && fixture?.status === "scheduled";

  function togglePlayer(membershipId: string) {
    if (!canSelect) {
      return;
    }

    setError("");
    setSaved(false);

    setSelectedIds((current) =>
      current.includes(membershipId)
        ? current.filter((id) => id !== membershipId)
        : [...current, membershipId],
    );
  }

  function selectAvailable() {
    setError("");
    setSaved(false);

    setSelectedIds(
      players
        .filter((item) => item.status === "available")
        .map((item) => item.player.membershipId),
    );
  }

  function selectAll() {
    setError("");
    setSaved(false);

    setSelectedIds(players.map((item) => item.player.membershipId));
  }

  function clearSelection() {
    setError("");
    setSaved(false);
    setSelectedIds([]);
  }

  function saveSquad() {
    if (!fixture || !canSelect) {
      return;
    }

    setError("");
    setSaved(false);

    try {
      const currentMatch =
        getMatchByFixture(fixture.id) ??
        prepareMatch(fixture.id, {
          numberOfPeriods: 2,
          minutesPerPeriod: 30,
          rollingSubstitutions: true,
        });

      saveMatchSquad(currentMatch.id, selectedIds);

      setSaved(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save matchday squad.",
      );
    }
  }

  if (!canManage || !fixture) {
    return (
      <View style={styles.unavailable}>
        <Text style={styles.heading}>Match unavailable</Text>

        <Text style={styles.description}>
          Select a fixture from your active team.
        </Text>

        <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
          <Text style={styles.secondaryButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const sortedPlayers = [...players].sort(
    (a, b) =>
      (a.player.shirtNumber ?? 999) - (b.player.shirtNumber ?? 999) ||
      a.player.lastName.localeCompare(b.player.lastName),
  );

  const historicalPlayers =
    match?.squad.filter(
      (player) =>
        !players.some(
          (item) => item.player.membershipId === player.membershipId,
        ),
    ) ?? [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Matchday Squad</Text>

      <Text style={styles.fixtureTitle}>
        {activeTeam?.name} vs {fixture.opposition}
      </Text>

      <Text style={styles.description}>
        Select the players who are actually attending today's match.
      </Text>

      <View style={styles.summary}>
        <Text style={styles.selectedCount}>{selectedIds.length}</Text>

        <Text style={styles.summaryLabel}>Players selected</Text>
      </View>

      {canSelect && (
        <View style={styles.shortcuts}>
          <Pressable style={styles.shortcutButton} onPress={selectAvailable}>
            <Text style={styles.shortcutText}>Available</Text>
          </Pressable>

          <Pressable style={styles.shortcutButton} onPress={selectAll}>
            <Text style={styles.shortcutText}>Select All</Text>
          </Pressable>

          <Pressable style={styles.shortcutButton} onPress={clearSelection}>
            <Text style={styles.shortcutText}>Clear All</Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.sectionHeading}>Registered Players</Text>

      <Text style={styles.description}>
        Availability is a guide only. You can select any active player.
      </Text>

      {sortedPlayers.length === 0 && (
        <Text style={styles.description}>No active registered players.</Text>
      )}

      {sortedPlayers.map((item) => {
        const player = item.player;

        const selected = selectedIds.includes(player.membershipId);

        return (
          <Pressable
            key={player.membershipId}
            disabled={!canSelect}
            accessibilityRole="checkbox"
            accessibilityState={{
              checked: selected,
              disabled: !canSelect,
            }}
            onPress={() => togglePlayer(player.membershipId)}
            style={[styles.playerCard, selected && styles.selectedPlayerCard]}
          >
            <View style={styles.shirtNumber}>
              <Text style={styles.shirtText}>{player.shirtNumber ?? "–"}</Text>
            </View>

            <View style={styles.playerInfo}>
              <Text style={styles.playerName}>
                {player.firstName} {player.lastName}
              </Text>

              <Text
                style={[
                  styles.availability,
                  {
                    color: availabilityColours[item.status],
                  },
                ]}
              >
                {availabilityLabels[item.status]}
              </Text>

              {item.requiresReconfirmation && (
                <Text style={styles.smallText}>Reconfirmation required</Text>
              )}
            </View>

            <View style={[styles.checkbox, selected && styles.checkedBox]}>
              {selected && <Text style={styles.checkmark}>✓</Text>}
            </View>
          </Pressable>
        );
      })}

      {historicalPlayers.length > 0 && (
        <>
          <Text style={styles.sectionHeading}>Previously Selected Players</Text>

          {historicalPlayers.map((player) => {
            const selected = selectedIds.includes(player.membershipId);

            return (
              <Pressable
                key={player.membershipId}
                disabled={!canSelect}
                onPress={() => togglePlayer(player.membershipId)}
                style={[
                  styles.playerCard,
                  selected && styles.selectedPlayerCard,
                ]}
              >
                <View style={styles.playerInfo}>
                  <Text style={styles.playerName}>
                    {player.firstName} {player.lastName}
                  </Text>

                  <Text style={styles.smallText}>
                    No longer an active team player
                  </Text>
                </View>

                <Text style={styles.playerName}>{selected ? "✓" : "○"}</Text>
              </Pressable>
            );
          })}
        </>
      )}

      {error !== "" && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {saved && (
        <View style={styles.successBox}>
          <Text style={styles.successText}>
            Matchday squad saved successfully.
          </Text>
        </View>
      )}

      {locked && (
        <Text style={styles.description}>This matchday squad is locked.</Text>
      )}

      {canSelect && (
        <Pressable
          style={[
            styles.saveButton,
            {
              backgroundColor: theme.primary,
            },
          ]}
          onPress={saveSquad}
        >
          <Text style={styles.saveButtonText}>
            Save Matchday Squad ({selectedIds.length})
          </Text>
        </Pressable>
      )}

      <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
        <Text style={styles.secondaryButtonText}>Back to Fixture</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },

  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 12,
  },

  unavailable: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
    gap: 16,
  },

  heading: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0f172a",
  },

  fixtureTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#334155",
  },

  description: {
    fontSize: 14,
    color: "#64748b",
    lineHeight: 21,
  },

  summary: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 20,
    alignItems: "center",
  },

  selectedCount: {
    fontSize: 38,
    fontWeight: "800",
    color: "#15803d",
  },

  summaryLabel: {
    fontSize: 14,
    color: "#64748b",
  },

  shortcuts: {
    flexDirection: "row",
    gap: 8,
  },

  shortcutButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    alignItems: "center",
  },

  shortcutText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },

  sectionHeading: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 10,
  },

  playerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },

  selectedPlayerCard: {
    borderColor: "#16a34a",
    backgroundColor: "#f0fdf4",
  },

  shirtNumber: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
  },

  shirtText: {
    fontSize: 17,
    fontWeight: "800",
    color: "#334155",
  },

  playerInfo: {
    flex: 1,
    gap: 4,
  },

  playerName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },

  availability: {
    fontSize: 13,
    fontWeight: "600",
  },

  smallText: {
    fontSize: 12,
    color: "#64748b",
  },

  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#cbd5e1",
    alignItems: "center",
    justifyContent: "center",
  },

  checkedBox: {
    backgroundColor: "#16a34a",
    borderColor: "#16a34a",
  },

  checkmark: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 16,
  },

  saveButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },

  saveButtonText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 16,
  },

  secondaryButton: {
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
  },

  secondaryButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
  },

  errorBox: {
    backgroundColor: "#fef2f2",
    padding: 14,
    borderRadius: 10,
  },

  errorText: {
    color: "#b91c1c",
    fontSize: 14,
  },

  successBox: {
    backgroundColor: "#dcfce7",
    padding: 14,
    borderRadius: 10,
  },

  successText: {
    color: "#166534",
    fontSize: 14,
    fontWeight: "600",
  },
});
