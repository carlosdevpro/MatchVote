import PermanentFootballOperations from "../components/PermanentFootballOperations";
import { useLocalSearchParams } from "expo-router";

import { useRouter } from "expo-router";
import { useState } from "react";

import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";
import { useFixtures } from "../context/FixtureContext";
import { useAppTheme } from "../hooks/useAppTheme";

import type { ThemeColours } from "../constants/appTheme";
import type { Fixture, TeamEvent, TeamCalendarEntry, CalendarEventStatus, TeamEventEditScope } from "../types";
import { useTeamEvents } from "../context/TeamEventContext";
import { usePlayerAccounts } from "../context/PlayerAccountContext";

const eventLabels = { training: "Training", tournament: "Tournament", meeting: "Meeting", social: "Social", presentation: "Presentation", other: "Other" };
const eventColours = { training: "#0D9488", tournament: "#DB2777", meeting: "#B45309", social: "#0891B2", presentation: "#9333EA", other: "#64748B" };

// ==========================================
// CALENDAR HELPERS
// ==========================================

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(value: string): string {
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

// ==========================================
// TEAM CALENDAR SCREEN
// ==========================================

function LegacyTeamCalendarScreen() {
  const router = useRouter();

  const { activeTeam } = useClubs();

  const { activeTeamFixtures, getFixtureSummary } = useFixtures();

  const { activeTeamEvents, updateEventStatus, getEventSummary } = useTeamEvents();
  const { activePlayerAccount } = usePlayerAccounts();
  const [pending, setPending] = useState<{ id: string; status: CalendarEventStatus; scope: TeamEventEditScope } | null>(null);
  const [error, setError] = useState("");
  const clubId = activeTeam?.clubId ?? undefined;

  const { theme } = useAppTheme(clubId);

  const styles = createStyles(theme);

  const [month, setMonth] = useState(() => {
    const today = new Date();

    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));

  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");

  // ========================================
  // TEAM ACCESS
  // ========================================

  if (!__DEV__ || activePlayerAccount || !activeTeam || activeTeam.status !== "active") {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>No Team Selected</Text>

        <Text style={styles.description}>
          Select an active team to view its calendar.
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

  // ========================================
  // SHARED FIXTURE RECORDS
  // ========================================

  const fixtures = activeTeamFixtures
    .filter((fixture) => fixture.status !== "removed")
    .sort((a, b) =>
      `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`),
    );

  const today = dateKey(new Date());

  const entries: TeamCalendarEntry[] = [...fixtures, ...activeTeamEvents].sort((a,b) =>
    `${a.date}T${a.startTime ?? "00:00"}`.localeCompare(`${b.date}T${b.startTime ?? "00:00"}`));
  function occursOn(entry: TeamCalendarEntry, date: string) {
    return entry.date <= date && (entry.eventType === "fixture" ? entry.date : entry.endDate) >= date;
  }
  const selectedEntries = entries.filter(entry => occursOn(entry, selectedDate));
  const upcomingEntries = entries.filter(entry => entry.status === "scheduled" && (entry.eventType === "fixture" ? entry.date : entry.endDate) >= today);

  // ========================================
  // MONTHLY CALENDAR
  // ========================================

  const year = month.getFullYear();
  const monthIndex = month.getMonth();

  const firstDay = new Date(year, monthIndex, 1);

  const offset = (firstDay.getDay() + 6) % 7;

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;

  const calendarDays = Array.from({ length: cellCount }, (_, index) => {
    const day = index - offset + 1;

    if (day < 1 || day > daysInMonth) {
      return null;
    }

    return new Date(year, monthIndex, day);
  });

  const monthLabel = month.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

  function changeMonth(direction: number) {
    const next = new Date(year, monthIndex + direction, 1);

    setMonth(next);
    setSelectedDate(dateKey(next));
  }

  function returnToToday() {
    const now = new Date();

    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));

    setSelectedDate(dateKey(now));
  }

  function fixtureColour(fixture: Fixture): string {
    if (fixture.status === "cancelled") {
      return theme.danger;
    }

    if (fixture.status === "postponed") {
      return theme.warning;
    }

    if (fixture.status === "completed") {
      return theme.secondaryText;
    }

    if (fixture.location === "away") {
      return "#3B82F6";
    }

    if (fixture.location === "neutral") {
      return "#A855F7";
    }

    return theme.success;
  }

  // ========================================
  // FIXTURE CARDS
  // ========================================

  function entryColour(entry: TeamCalendarEntry): string {
    if (entry.eventType === "fixture") return fixtureColour(entry);
    if (entry.status === "cancelled") return theme.danger;
    if (entry.status === "postponed") return theme.warning;
    if (entry.status === "completed") return theme.secondaryText;
    return eventColours[entry.eventType];
  }

  function renderEvent(event: TeamEvent) {
    const summary = event.requiresAvailability ? getEventSummary(event.id) : null;
    const editable = event.status === "scheduled" || event.status === "postponed";
    function action(label: string, status: CalendarEventStatus, scope: TeamEventEditScope = "single") {
      return <ActionButton label={label} variant="neutral" clubId={clubId} onPress={() => { setError(""); setPending({id: event.id, status, scope}); }} />;
    }
    return <View key={event.id} style={[styles.card, {borderLeftWidth: 4, borderLeftColor: entryColour(event)}]}>
      <View style={styles.statusRow}>
        <Text style={styles.eventType}>{eventLabels[event.eventType]}{event.seriesId ? " · Recurring" : ""}</Text>
        <Text style={[styles.status, {color: entryColour(event)}]}>{capitalise(event.status)}</Text>
      </View>
      <Text style={styles.fixtureTitle}>{event.title}</Text>
      <Text style={styles.description}>{formatDate(event.date)}{event.endDate !== event.date ? ` – ${formatDate(event.endDate)}` : ""}</Text>
      <Text style={styles.detail}>{event.timeMode === "all_day" ? "All day" : event.timeMode === "to_be_confirmed" ? "Times to be confirmed" : `Start: ${event.startTime}${event.endTime ? ` · Finish: ${event.endTime}` : ""}`}</Text>
      {event.arrivalTime ? <Text style={styles.detail}>Arrival: {event.arrivalTime}</Text> : null}
      {[event.venue, [event.address,event.postcode].filter(Boolean).join(" "), event.pitchInformation, event.accessInstructions, event.kitRequirements ? `Kit: ${event.kitRequirements}` : "", event.notes].filter(Boolean).map((value,index) => <Text key={index} style={styles.description}>{value}</Text>)}
      {summary ? <>
        <Text style={styles.detail}>{summary.available} Available · {summary.unavailable} Unavailable · {summary.unsure} Unsure · {summary.awaitingResponse} Awaiting</Text>
        <ActionButton label="View Player Availability" variant="neutral" clubId={clubId} onPress={() => router.push({pathname: "/event-availability", params: {eventId: event.id}})} />
      </> : <Text style={styles.description}>Availability not required</Text>}
      {editable && <ActionButton label="Edit Event" variant="primary" clubId={clubId} onPress={() => router.push({pathname: "/edit-team-event", params: {eventId: event.id}})} />}
      {pending?.id === event.id ? <View style={styles.card}>
        <Text style={styles.detail}>Confirm {pending.status === "scheduled" ? "rescheduling" : pending.status === "removed" ? "removal" : pending.status === "completed" ? "completion" : pending.status === "postponed" ? "postponement" : "cancellation"}{pending.scope === "this_and_future" ? " of this and future sessions" : " of this event"}?</Text>
        <ActionButton label="Confirm" variant="primary" clubId={clubId} onPress={() => {try {updateEventStatus(event.id,pending.status,pending.scope);setPending(null);setError("");} catch(err) {setError(err instanceof Error ? err.message : "Unable to update event.");}}} />
        {error ? <Text style={{color: theme.danger}}>{error}</Text> : null}
        <ActionButton label="Go Back" variant="neutral" clubId={clubId} onPress={() => {setPending(null);setError("");}} />
      </View> : <>
        {event.status === "scheduled" && action("Postpone Event", "postponed")}
        {event.status === "postponed" && action("Restore Scheduled Status", "scheduled")}
        {event.status === "scheduled" && action("Mark Completed", "completed")}
        {editable && action("Cancel Event", "cancelled")}
        {editable && event.seriesId && action("Cancel This and Future Sessions", "cancelled", "this_and_future")}
        {(editable || event.status === "cancelled") && action("Remove Event", "removed")}
      </>}
    </View>;
  }

  function renderEntry(entry: TeamCalendarEntry) {
    return entry.eventType === "fixture" ? renderFixture(entry) : renderEvent(entry);
  }

  function renderFixture(fixture: Fixture) {
    const summary = getFixtureSummary(fixture.id);

    return (
      <View
        key={fixture.id}
        style={[
          styles.card,
          {
            borderLeftWidth: 4,
            borderLeftColor: entryColour(fixture),
          },
        ]}
      >
        <View style={styles.statusRow}>
          <Text style={styles.eventType}>
            {capitalise(fixture.location)} · {capitalise(fixture.fixtureType)}
          </Text>

          <Text style={[styles.status, { color: fixtureColour(fixture) }]}>
            {capitalise(fixture.status)}
          </Text>
        </View>

        <Text style={styles.fixtureTitle}>
          {team.name} vs {fixture.opposition}
        </Text>

        <Text style={styles.description}>{formatDate(fixture.date)}</Text>

        <Text style={styles.detail}>Kick-off: {fixture.startTime}</Text>

        {fixture.arrivalTime && (
          <Text style={styles.detail}>Meet time: {fixture.arrivalTime}</Text>
        )}

        {fixture.venue !== "" && (
          <Text style={styles.detail}>Venue: {fixture.venue}</Text>
        )}

        {fixture.address !== "" && (
          <Text style={styles.description}>
            {fixture.address} {fixture.postcode}
          </Text>
        )}

        {fixture.status === "scheduled" && (
          <>
            <Text style={styles.sectionTitle}>Player Availability</Text>

            <View style={styles.availabilityRow}>
              {[
                {
                  label: "Available",
                  count: summary.available,
                  colour: theme.success,
                },
                {
                  label: "Unavailable",
                  count: summary.unavailable,
                  colour: theme.danger,
                },
                {
                  label: "Unsure",
                  count: summary.unsure,
                  colour: theme.warning,
                },
                {
                  label: "Awaiting",
                  count: summary.awaitingResponse,
                  colour: theme.secondaryText,
                },
              ].map((item) => (
                <View key={item.label} style={styles.availabilityItem}>
                  <Text
                    style={[styles.availabilityCount, { color: item.colour }]}
                  >
                    {item.count}
                  </Text>

                  <Text style={styles.smallText}>{item.label}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <ActionButton
          label="View Player Availability"
          onPress={() =>
            router.push({
              pathname: "/availability",
              params: { fixtureId: fixture.id },
            })
          }
          variant="primary"
          clubId={clubId}
        />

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
            clubId={clubId}
          />
        )}
      </View>
    );
  }

  // ========================================
  // SCREEN CONTENT
  // ========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Team Calendar</Text>

      <Text style={styles.subtitle}>
        {team.ageGroup} {team.name}
      </Text>

      <Text style={styles.description}>Season {team.season}</Text>

      <ActionButton
        label="+ Create Fixture"
        onPress={() => router.push({ pathname: "/edit-fixture", params: { date: selectedDate } })}
        variant="primary"
        clubId={clubId}
      />

      <ActionButton label="+ Create Event" onPress={() => router.push({pathname: "/edit-team-event", params: {date: selectedDate}})} variant="primary" clubId={clubId} />

      {/* VIEW SELECTOR */}

      <View style={styles.viewSelector}>
        {(["calendar", "list"] as const).map((mode) => (
          <Pressable
            key={mode}
            accessibilityRole="button"
            accessibilityState={{
              selected: viewMode === mode,
            }}
            onPress={() => setViewMode(mode)}
            style={[
              styles.viewButton,
              viewMode === mode && styles.selectedButton,
            ]}
          >
            <Text
              style={[
                styles.viewButtonText,
                viewMode === mode && styles.selectedButtonText,
              ]}
            >
              {mode === "calendar" ? "Monthly Calendar" : "Upcoming Events"}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* MONTHLY CALENDAR */}

      {viewMode === "calendar" && (
        <>
          <View style={styles.card}>
            <View style={styles.monthHeader}>
              <Pressable
                accessibilityLabel="Previous month"
                accessibilityRole="button"
                onPress={() => changeMonth(-1)}
                style={styles.monthArrow}
              >
                <Text style={styles.arrowText}>‹</Text>
              </Pressable>

              <Text style={styles.monthTitle}>{monthLabel}</Text>

              <Pressable
                accessibilityLabel="Next month"
                accessibilityRole="button"
                onPress={() => changeMonth(1)}
                style={styles.monthArrow}
              >
                <Text style={styles.arrowText}>›</Text>
              </Pressable>
            </View>

            <View style={styles.calendarGrid}>
              {weekdays.map((day) => (
                <View key={day} style={styles.weekdayCell}>
                  <Text style={styles.weekday}>{day}</Text>
                </View>
              ))}

              {calendarDays.map((date, index) => {
                if (!date) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />;
                }

                const key = dateKey(date);

                const dayEntries = entries.filter(entry => occursOn(entry, key));

                const selected = selectedDate === key;

                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={
                      `${formatDate(key)}, ` + `${dayEntries.length} events`
                    }
                    accessibilityState={{ selected }}
                    onPress={() => setSelectedDate(key)}
                    style={styles.dayCell}
                  >
                    <View
                      style={[
                        styles.dayContent,
                        key === today && styles.todayCell,
                        selected && styles.selectedDay,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          selected && styles.selectedDayText,
                        ]}
                      >
                        {date.getDate()}
                      </Text>

                      <View style={styles.dotRow}>
                        {dayEntries.slice(0, 3).map((fixture) => (
                          <View
                            key={fixture.id}
                            style={[
                              styles.dot,
                              {
                                backgroundColor: selected
                                  ? theme.onPrimary
                                  : entryColour(fixture),
                              },
                            ]}
                          />
                        ))}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* CALENDAR LEGEND */}

            <View style={styles.legend}>
              {[
                {
                  label: "Home",
                  colour: theme.success,
                },
                {
                  label: "Away",
                  colour: "#3B82F6",
                },
                {
                  label: "Neutral",
                  colour: "#A855F7",
                },
                {
                  label: "Postponed",
                  colour: theme.warning,
                },
                {
                  label: "Cancelled",
                  colour: theme.danger,
                },
                {
                  label: "Completed",
                  colour: theme.secondaryText,
                },
                ...Object.entries(eventLabels).map(([key,label]) => ({label, colour: eventColours[key as keyof typeof eventColours]})),
              ].map((item) => (
                <View key={item.label} style={styles.legendItem}>
                  <View
                    style={[styles.dot, { backgroundColor: item.colour }]}
                  />

                  <Text style={styles.smallText}>{item.label}</Text>
                </View>
              ))}
            </View>

            <ActionButton
              label="Return to Today"
              onPress={returnToToday}
              variant="neutral"
              clubId={clubId}
            />
          </View>

          <Text style={styles.sectionTitle}>{formatDate(selectedDate)}</Text>

          {selectedEntries.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.description}>
                No events scheduled for this date.
              </Text>
            </View>
          ) : (
            selectedEntries.map(renderEntry)
          )}
        </>
      )}

      {/* UPCOMING EVENTS LIST */}

      {viewMode === "list" && (
        <>
          <Text style={styles.sectionTitle}>Upcoming Events</Text>

          {upcomingEntries.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.description}>
                No upcoming events scheduled.
              </Text>
            </View>
          ) : (
            upcomingEntries.map(renderEntry)
          )}
        </>
      )}

      <ActionButton
        label="Manage Fixtures"
        onPress={() => router.push("/fixtures")}
        variant="neutral"
        clubId={clubId}
      />

      <ActionButton
        label="Return to Team Dashboard"
        onPress={() => router.dismissTo("/team-dashboard")}
        variant="neutral"
        clubId={clubId}
      />
    </ScrollView>
  );
}

// ==========================================
// CALENDAR STYLING
// ==========================================

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },

    container: {
      width: "100%",
      maxWidth: 800,
      alignSelf: "center",
      padding: 20,
      paddingBottom: 40,
      gap: 12,
    },

    title: {
      fontSize: 30,
      fontWeight: "bold",
      color: theme.text,
    },

    subtitle: {
      fontSize: 20,
      fontWeight: "600",
      color: theme.text,
    },

    description: {
      fontSize: 14,
      lineHeight: 21,
      color: theme.secondaryText,
    },

    card: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 14,
      padding: 16,
      gap: 12,
    },

    viewSelector: {
      flexDirection: "row",
      gap: 8,
    },

    viewButton: {
      flex: 1,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      alignItems: "center",
      backgroundColor: theme.surface,
    },

    selectedButton: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },

    viewButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: theme.text,
      textAlign: "center",
    },

    selectedButtonText: {
      color: theme.onPrimary,
    },

    monthHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    monthTitle: {
      fontSize: 20,
      fontWeight: "bold",
      color: theme.text,
    },

    monthArrow: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
      backgroundColor: theme.surfaceSecondary,
    },

    arrowText: {
      fontSize: 32,
      color: theme.text,
    },

    calendarGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
    },

    weekdayCell: {
      width: "14.2857%",
      alignItems: "center",
      paddingVertical: 10,
    },

    weekday: {
      fontSize: 12,
      fontWeight: "600",
      color: theme.secondaryText,
    },

    dayCell: {
      width: "14.2857%",
      padding: 2,
    },

    dayContent: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "transparent",
      gap: 5,
    },

    todayCell: {
      borderColor: theme.primary,
    },

    selectedDay: {
      backgroundColor: theme.primary,
    },

    dayText: {
      fontSize: 15,
      fontWeight: "600",
      color: theme.text,
    },

    selectedDayText: {
      color: theme.onPrimary,
    },

    dotRow: {
      flexDirection: "row",
      gap: 3,
      minHeight: 6,
    },

    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },

    legend: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
      paddingVertical: 8,
    },

    legendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    smallText: {
      fontSize: 11,
      color: theme.secondaryText,
      textAlign: "center",
    },

    sectionTitle: {
      fontSize: 18,
      fontWeight: "bold",
      color: theme.text,
    },

    statusRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },

    eventType: {
      fontSize: 13,
      color: theme.secondaryText,
      fontWeight: "600",
    },

    status: {
      fontSize: 13,
      fontWeight: "bold",
    },

    fixtureTitle: {
      fontSize: 20,
      fontWeight: "bold",
      color: theme.text,
    },

    detail: {
      fontSize: 15,
      color: theme.text,
    },

    availabilityRow: {
      flexDirection: "row",
      gap: 5,
    },

    availabilityItem: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 12,
      backgroundColor: theme.surfaceSecondary,
      borderRadius: 8,
      gap: 5,
    },

    availabilityCount: {
      fontSize: 23,
      fontWeight: "bold",
    },
  });
}


export default function TeamCalendarScreen() {
 const {teamId} = useLocalSearchParams<{teamId?: string}>();
 return typeof teamId === "string" && teamId ? <PermanentFootballOperations teamId={teamId} mode="calendar" /> : <LegacyTeamCalendarScreen />;
}
