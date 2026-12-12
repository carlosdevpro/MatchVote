import { useRouter } from "expo-router";

import { ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";
import { useClubs } from "../context/ClubContext";

export default function ClubDashboardScreen() {
  const router = useRouter();

  // Retrieve club and team information from Context.
  const { activeClub, clubs, selectClub, activeClubTeams } = useClubs();

  // Calculate the number of active teams.
  const activeTeams = activeClubTeams.filter(
    (team) => team.status === "active",
  );

  // Calculate the number of archived teams.
  const archivedTeams = activeClubTeams.filter(
    (team) => team.status === "archived",
  );

  // ========================================
  // NAVIGATION
  // ========================================

  function handleCreateClub() {
    router.push("/create-club");
  }

  function handleCreateTeam() {
    router.push("/create-team");
  }

  function handleReturnHome() {
    router.replace("/");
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
          Create a club or select an existing club to access your dashboard.
        </Text>

        {clubs.map((club) => (
          <ActionButton
            key={club.id}
            label={club.name}
            onPress={() => selectClub(club.id)}
            colour="#203329"
          />
        ))}

        <ActionButton label="Create a Club" onPress={handleCreateClub} />

        <ActionButton
          label="Return Home"
          onPress={handleReturnHome}
          colour="#374151"
        />
      </ScrollView>
    );
  }

  // ========================================
  // CLUB DASHBOARD
  // ========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* Club identity */}
      <View style={styles.branding}>
        <Text style={styles.icon}>🛡️</Text>

        <Text style={styles.title}>{activeClub.name}</Text>

        <Text style={styles.clubReference}>{activeClub.id}</Text>

        <Text style={styles.subtitle}>
          {[activeClub.town, activeClub.country].filter(Boolean).join(", ")}
        </Text>

        <View style={styles.roleBadge}>
          <Text style={styles.roleText}>Club Administrator — Demo</Text>
        </View>
      </View>

      {/* Club statistics */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          {/* Dynamically display active team count. */}
          <Text style={styles.statNumber}>{activeTeams.length}</Text>

          <Text style={styles.statLabel}>Teams</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>0</Text>

          <Text style={styles.statLabel}>Players</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>0</Text>

          <Text style={styles.statLabel}>Members</Text>
        </View>
      </View>

      {/* Active football teams */}
      <Text style={styles.sectionTitle}>Your Teams</Text>

      {activeTeams.length === 0 ? (
        // Display this card if no teams exist.
        <View style={styles.card}>
          <Text style={styles.emptyIcon}>👥</Text>

          <Text style={styles.cardTitle}>No Teams Yet</Text>

          <Text style={styles.cardText}>
            Create your first team to start adding players, managers and
            parents.
          </Text>

          {/* Team registration is now enabled. */}
          <ActionButton
            label="Create Your First Team"
            onPress={handleCreateTeam}
          />
        </View>
      ) : (
        // Display all active teams.
        <View>
          {activeTeams.map((team) => (
            <View key={team.id} style={styles.teamCard}>
              <View style={styles.teamHeader}>
                <View style={styles.teamIdentity}>
                  <Text style={styles.teamIcon}>⚽</Text>

                  <View style={styles.teamNameContainer}>
                    <Text style={styles.teamName}>
                      {team.ageGroup} {team.name}
                    </Text>

                    <Text style={styles.teamSeason}>Season {team.season}</Text>
                  </View>
                </View>

                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>Active</Text>
                </View>
              </View>

              <View style={styles.separator} />

              <Text style={styles.detailLabel}>Team reference</Text>

              <Text style={styles.detailValue} selectable>
                {team.id}
              </Text>

              <Text style={styles.detailLabel}>Team joining code</Text>

              <Text style={styles.joiningCode} selectable>
                {team.joiningCode}
              </Text>

              {/* Placeholder statistics */}
              <View style={styles.teamStatsRow}>
                <View style={styles.teamStat}>
                  <Text style={styles.teamStatNumber}>0</Text>

                  <Text style={styles.statLabel}>Players</Text>
                </View>

                <View style={styles.teamStat}>
                  <Text style={styles.teamStatNumber}>0</Text>

                  <Text style={styles.statLabel}>Managers</Text>
                </View>

                <View style={styles.teamStat}>
                  <Text style={styles.teamStatNumber}>0</Text>

                  <Text style={styles.statLabel}>Parents</Text>
                </View>
              </View>

              {/* Team management will be added later. */}
              <ActionButton label="Manage Team" onPress={() => {}} disabled />
            </View>
          ))}

          {/* Allow the club to register more teams. */}
          <ActionButton
            label="+ Create Another Team"
            onPress={handleCreateTeam}
          />
        </View>
      )}

      {/* Archived teams */}
      {archivedTeams.length > 0 && (
        <View>
          <Text style={styles.sectionTitle}>Archived Teams</Text>

          {archivedTeams.map((team) => (
            <View key={team.id} style={styles.card}>
              <Text style={styles.teamName}>
                {team.ageGroup} {team.name}
              </Text>

              <Text style={styles.teamSeason}>Season {team.season}</Text>

              <Text style={styles.archivedText}>Archived</Text>
            </View>
          ))}
        </View>
      )}

      {/* Club management */}
      <Text style={styles.sectionTitle}>Club Management</Text>

      <ActionButton
        label="Manage Club Members"
        onPress={() => {}}
        colour="#203329"
        disabled
      />

      <ActionButton
        label="Membership Requests"
        onPress={() => {}}
        colour="#203329"
        disabled
      />

      <ActionButton
        label="Club Settings"
        onPress={() => {}}
        colour="#203329"
        disabled
      />

      {/* Switch between registered clubs */}
      {clubs.length > 1 && (
        <View style={styles.switchSection}>
          <Text style={styles.sectionTitle}>Switch Club</Text>

          {clubs.map((club) => (
            <ActionButton
              key={club.id}
              label={club.id === activeClub.id ? `${club.name} ✓` : club.name}
              onPress={() => selectClub(club.id)}
              colour={club.id === activeClub.id ? "#166534" : "#203329"}
            />
          ))}
        </View>
      )}

      {/* Development notice */}
      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          Development mode: club and team information is stored temporarily in
          React Context. Permanent storage and account permissions will be
          introduced with our database.
        </Text>
      </View>

      <ActionButton
        label="Return Home"
        onPress={handleReturnHome}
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

  branding: {
    alignItems: "center",
    marginBottom: 25,
  },

  icon: {
    fontSize: 60,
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

  clubReference: {
    fontSize: 18,
    fontWeight: "600",
    color: "#4ade80",
    textAlign: "center",
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 15,
    color: "#b5c7bb",
    textAlign: "center",
    lineHeight: 23,
    marginBottom: 15,
  },

  roleBadge: {
    backgroundColor: "#203329",
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },

  roleText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#4ade80",
  },

  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 25,
  },

  statCard: {
    flex: 1,
    backgroundColor: "#203329",
    paddingVertical: 20,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: "center",
  },

  statNumber: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#4ade80",
    marginBottom: 5,
  },

  statLabel: {
    fontSize: 13,
    color: "#b5c7bb",
  },

  sectionTitle: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#ffffff",
    marginTop: 20,
    marginBottom: 15,
  },

  card: {
    backgroundColor: "#203329",
    padding: 20,
    borderRadius: 14,
    marginBottom: 15,
  },

  emptyIcon: {
    fontSize: 40,
    textAlign: "center",
    marginBottom: 12,
  },

  cardTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 10,
  },

  cardText: {
    fontSize: 15,
    color: "#b5c7bb",
    textAlign: "center",
    lineHeight: 23,
    marginBottom: 10,
  },

  teamCard: {
    backgroundColor: "#203329",
    borderRadius: 14,
    padding: 20,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#405548",
  },

  teamHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },

  teamIdentity: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },

  teamIcon: {
    fontSize: 30,
  },

  teamNameContainer: {
    flex: 1,
  },

  teamName: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 5,
  },

  teamSeason: {
    fontSize: 13,
    color: "#b5c7bb",
  },

  activeBadge: {
    backgroundColor: "#166534",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  activeBadgeText: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#bbf7d0",
  },

  separator: {
    height: 1,
    backgroundColor: "#405548",
    marginVertical: 18,
  },

  detailLabel: {
    fontSize: 12,
    color: "#a1b5a7",
    marginBottom: 5,
  },

  detailValue: {
    fontSize: 15,
    color: "#ffffff",
    marginBottom: 15,
  },

  joiningCode: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#4ade80",
    letterSpacing: 3,
    marginBottom: 20,
  },

  teamStatsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 5,
  },

  teamStat: {
    flex: 1,
    backgroundColor: "#101c16",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },

  teamStatNumber: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 4,
  },

  archivedText: {
    color: "#a1b5a7",
    fontSize: 13,
    marginTop: 12,
  },

  switchSection: {
    marginTop: 20,
  },

  notice: {
    backgroundColor: "#263b2e",
    borderRadius: 10,
    padding: 15,
    marginTop: 30,
    marginBottom: 10,
  },

  noticeText: {
    fontSize: 13,
    color: "#b5c7bb",
    lineHeight: 21,
  },

  footer: {
    fontSize: 12,
    color: "#84958b",
    textAlign: "center",
    marginTop: 35,
  },
});
