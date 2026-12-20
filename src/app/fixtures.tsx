import { useRouter } from "expo-router";
import { useState } from "react";

import { ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { useFixtures } from "../context/FixtureContext";
import { useAppTheme } from "../hooks/useAppTheme";

import type { CalendarEventStatus, Fixture } from "../types";

// ==========================================
// FIXTURE DISPLAY HELPERS
// ==========================================

function formatFixtureDate(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function getStatusLabel(status: CalendarEventStatus): string {
  switch (status) {
    case "scheduled":
      return "Scheduled";

    case "postponed":
      return "Postponed";

    case "cancelled":
      return "Cancelled";

    case "completed":
      return "Completed";

    case "removed":
      return "Removed";
  }
}

// ==========================================
// FIXTURES SCREEN
// ==========================================

export default function FixturesScreen() {
  const router = useRouter();
  const { activeTeam } = useClubs();
  const { theme } = useAppTheme(activeTeam?.clubId ?? undefined);

  const { activeTeamFixtures, getFixtureSummary, updateFixtureStatus } =
    useFixtures();
  const [pending, setPending] = useState<{
    fixtureId: string;
    status: CalendarEventStatus;
    label: string;
  } | null>(null);
  const [error, setError] = useState("");

  // ========================================
  // ACTIVE TEAM VALIDATION
  // ========================================

  if (!activeTeam || activeTeam.status !== "active") {
    return (
      <ScrollView
        style={{
          backgroundColor: theme.background,
        }}
        contentContainerStyle={styles.container}
      >
        <Text style={[styles.title, { color: theme.text }]}>Fixtures</Text>

        <Text style={{ color: theme.text }}>
          Select an active team to manage fixtures.
        </Text>

        <ActionButton
          label="Return"
          onPress={() => router.back()}
          variant="neutral"
        />
      </ScrollView>
    );
  }

  const team = activeTeam;

  const scheduledFixtures = activeTeamFixtures.filter(
    (fixture) => fixture.status === "scheduled",
  );

  const postponedFixtures = activeTeamFixtures.filter(
    (fixture) => fixture.status === "postponed",
  );

  const previousFixtures = activeTeamFixtures.filter(
    (fixture) =>
      fixture.status === "completed" || fixture.status === "cancelled",
  );

  // ========================================
  // FIXTURE CARD
  // ========================================

  function renderStatusActions(fixture: Fixture) {
    const actions: { status: CalendarEventStatus; label: string }[] = [];
    if (fixture.status === "scheduled")
      actions.push(
        { status: "postponed", label: "Postpone Fixture" },
        { status: "cancelled", label: "Cancel Fixture" },
        { status: "completed", label: "Complete Fixture" },
        { status: "removed", label: "Remove Fixture" },
      );
    if (fixture.status === "postponed")
      actions.push(
        { status: "scheduled", label: "Reschedule Fixture" },
        { status: "cancelled", label: "Cancel Fixture" },
        { status: "removed", label: "Remove Fixture" },
      );
    if (fixture.status === "cancelled")
      actions.push({ status: "removed", label: "Remove Fixture" });
    if (!actions.length) return null;
    if (pending?.fixtureId === fixture.id) {
      const action = pending;
      return (
        <View style={[styles.card, { borderColor: theme.border }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Confirm {action.label}
          </Text>
          <Text style={{ color: theme.text }}>
            {action.status === "scheduled"
              ? "The saved date and time will be used. Edit them first if necessary. Players must reconfirm availability."
              : action.status === "removed"
                ? "This fixture will be hidden. This cannot be undone in the app."
                : "Availability responses will close."}
          </Text>
          {error !== "" && <Text style={{ color: "#DC2626" }}>{error}</Text>}
          <ActionButton
            label={"Confirm " + action.label}
            variant="primary"
            clubId={team.clubId ?? undefined}
            onPress={() => {
              try {
                updateFixtureStatus(action.fixtureId, action.status);
                setPending(null);
                setError("");
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Unable to update fixture.",
                );
              }
            }}
          />
          <ActionButton
            label="Go Back"
            variant="neutral"
            onPress={() => {
              setPending(null);
              setError("");
            }}
          />
        </View>
      );
    }
    return (
      <View style={{ gap: 8 }}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Fixture Management
        </Text>
        {actions.map((action) => (
          <ActionButton
            key={action.status}
            label={action.label}
            variant="neutral"
            disabled={pending !== null}
            onPress={() => {
              setError("");
              setPending({ fixtureId: fixture.id, ...action });
            }}
          />
        ))}
      </View>
    );
  }

  function renderFixture(fixture: Fixture) {
    const summary = getFixtureSummary(fixture.id);

    return (
      <View
        key={fixture.id}
        style={[styles.card, { borderColor: theme.text + "30" }]}
      >
        <Text style={[styles.cardTitle, { color: theme.text }]}>
          {team.name} vs {fixture.opposition}
        </Text>

        <Text style={[styles.status, { color: theme.text }]}>
          {getStatusLabel(fixture.status)}
        </Text>

        <Text style={{ color: theme.text }}>
          {formatFixtureDate(fixture.date)}
        </Text>

        <Text style={{ color: theme.text }}>Kick-off: {fixture.startTime}</Text>

        {fixture.arrivalTime && (
          <Text style={{ color: theme.text }}>
            Meet Time: {fixture.arrivalTime}
          </Text>
        )}

        <Text style={{ color: theme.text }}>
          {capitalise(fixture.location)}
          {" · "}
          {capitalise(fixture.fixtureType)}
        </Text>

        <Text style={{ color: theme.text }}>
          Venue: {fixture.venue || "To be confirmed"}
        </Text>

        {fixture.status === "scheduled" && (
          <>
            <View
              style={[
                styles.divider,
                {
                  backgroundColor: theme.text + "20",
                },
              ]}
            />

            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Player Availability
            </Text>

            <Text style={{ color: theme.text }}>
              Registered players: {summary.totalPlayers}
            </Text>

            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNumber, { color: "#16A34A" }]}>
                  {summary.available}
                </Text>

                <Text style={[styles.summaryLabel, { color: theme.text }]}>
                  Available
                </Text>
              </View>

              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNumber, { color: "#DC2626" }]}>
                  {summary.unavailable}
                </Text>

                <Text style={[styles.summaryLabel, { color: theme.text }]}>
                  Unavailable
                </Text>
              </View>

              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNumber, { color: "#D97706" }]}>
                  {summary.unsure}
                </Text>

                <Text style={[styles.summaryLabel, { color: theme.text }]}>
                  Unsure
                </Text>
              </View>

              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNumber, { color: theme.text }]}>
                  {summary.awaitingResponse}
                </Text>

                <Text style={[styles.summaryLabel, { color: theme.text }]}>
                  No response
                </Text>
              </View>
            </View>

            <ActionButton
              label="View Player Availability"
              onPress={() =>
                router.push({
                  pathname: "/availability",
                  params: { fixtureId: fixture.id },
                })
              }
              variant="primary"
            />
          </>
        )}

        {(fixture.status === "scheduled" || fixture.status === "postponed") && (
          <ActionButton
            label="Edit Fixture"
            onPress={() =>
              router.push({
                pathname: "/edit-fixture",
                params: { fixtureId: fixture.id },
              })
            }
            variant="neutral"
          />
        )}
        {renderStatusActions(fixture)}
      </View>
    );
  }

  // ========================================
  // MAIN SCREEN
  // ========================================

  return (
    <ScrollView
      style={{
        backgroundColor: theme.background,
      }}
      contentContainerStyle={styles.container}
    >
      <Text style={[styles.title, { color: theme.text }]}>Fixtures</Text>

      <Text style={[styles.subtitle, { color: theme.text }]}>
        {team.name} · {team.season}
      </Text>

      <Text style={{ color: theme.text }}>
        Manage team fixtures and monitor player availability.
      </Text>

      <ActionButton
        label="+ Create Fixture"
        onPress={() => router.push("/edit-fixture")}
        variant="primary"
      />

      <ActionButton
        label="Team Calendar"
        onPress={() => router.push("/team-calendar")}
        variant="neutral"
        clubId={activeTeam?.clubId ?? undefined}
      />

      <ActionButton
        label="Player Availability"
        onPress={() => router.push("/availability")}
        variant="neutral"
      />

      <Text style={[styles.sectionTitle, { color: theme.text }]}>
        Scheduled Fixtures ({scheduledFixtures.length})
      </Text>

      {scheduledFixtures.length === 0 ? (
        <View style={[styles.card, { borderColor: theme.text + "30" }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            No fixtures scheduled
          </Text>

          <Text style={{ color: theme.text }}>
            Created fixtures will appear here automatically, together with
            player availability.
          </Text>
        </View>
      ) : (
        scheduledFixtures.map(renderFixture)
      )}

      {postponedFixtures.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Postponed Fixtures ({postponedFixtures.length})
          </Text>

          {postponedFixtures.map(renderFixture)}
        </>
      )}

      {previousFixtures.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Previous Fixtures ({previousFixtures.length})
          </Text>

          {previousFixtures.map(renderFixture)}
        </>
      )}

      <ActionButton
        label="Return to Team Dashboard"
        onPress={() => router.dismissTo("/team-dashboard")}
        variant="neutral"
      />
    </ScrollView>
  );
}

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
    width: "100%",
    maxWidth: 800,
    alignSelf: "center",
  },

  title: {
    fontSize: 28,
    fontWeight: "700",
  },

  subtitle: {
    fontSize: 16,
    fontWeight: "600",
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
  },

  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
  },

  status: {
    fontSize: 13,
    fontWeight: "600",
  },

  divider: {
    height: 1,
    marginVertical: 6,
  },

  summaryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginVertical: 8,
  },

  summaryItem: {
    flexBasis: "25%",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 2,
  },

  summaryNumber: {
    fontSize: 26,
    fontWeight: "700",
  },

  summaryLabel: {
    fontSize: 11,
    textAlign: "center",
  },
});
