import { useRouter } from "expo-router";

import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";

// ==========================================
// MATCHVOTE - WELCOME SCREEN
// ==========================================

export default function WelcomeScreen() {
  // Allows us to navigate between screens.
  const router = useRouter();

  // ==========================================
  // NAVIGATION HANDLERS
  // ==========================================

  function handleCreateClub() {
    router.push("/create-club");
  }

  function handleJoinTeam() {
    Alert.alert("Join a Team", "Team registration is coming soon.");
  }

  function handleSignIn() {
    Alert.alert("Sign In", "Account registration is coming soon.");
  }

  function handleOpenVoting() {
    router.push("/voting");
  }

  // ==========================================
  // WELCOME SCREEN INTERFACE
  // ==========================================

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* MATCHVOTE BRANDING */}

      <View style={styles.branding}>
        <Text style={styles.logo}>⚽</Text>

        <Text style={styles.appName}>MatchVote</Text>

        <Text style={styles.tagline}>Every performance counts.</Text>
      </View>

      {/* WELCOME MESSAGE */}

      <Text style={styles.title}>Welcome to MatchVote</Text>

      <Text style={styles.subtitle}>
        Bring your football community together one match at a time.
      </Text>

      {/* CREATE A CLUB */}

      <ActionButton label="Create a Club" onPress={handleCreateClub} />

      <Text style={styles.description}>
        Register your football club and start creating teams.
      </Text>

      {/* JOIN A TEAM */}

      <ActionButton
        label="Join a Team"
        onPress={handleJoinTeam}
        colour="#203329"
      />

      <Text style={styles.description}>
        Join an existing team using your unique joining code.
      </Text>

      {/* SIGN IN */}

      <ActionButton label="Sign In" onPress={handleSignIn} colour="#203329" />

      <Text style={styles.description}>
        Already registered? Access your account.
      </Text>

      {/* DEVELOPMENT ACCESS */}

      <View style={styles.developmentSection}>
        <Text style={styles.developmentTitle}>Development Access</Text>

        <ActionButton
          label="Open Voting Demo"
          onPress={handleOpenVoting}
          colour="#374151"
        />
      </View>

      {/* FOOTER */}

      <Text style={styles.footer}>MatchVote Development Version</Text>
    </ScrollView>
  );
}

// ==========================================
// SCREEN STYLES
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
    paddingTop: 60,
    paddingBottom: 40,
  },

  branding: {
    alignItems: "center",
    marginBottom: 40,
  },

  logo: {
    fontSize: 65,
    marginBottom: 10,
  },

  appName: {
    fontSize: 42,
    fontWeight: "bold",
    color: "#ffffff",
  },

  tagline: {
    fontSize: 16,
    color: "#4ade80",
    marginTop: 8,
  },

  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 12,
  },

  subtitle: {
    fontSize: 16,
    color: "#b5c7bb",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 25,
  },

  description: {
    fontSize: 13,
    color: "#a1b5a7",
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 12,
  },

  developmentSection: {
    marginTop: 30,
    paddingTop: 25,
    borderTopWidth: 1,
    borderTopColor: "#405548",
  },

  developmentTitle: {
    fontSize: 14,
    color: "#a1b5a7",
    textAlign: "center",
    fontWeight: "600",
  },

  footer: {
    fontSize: 12,
    color: "#84958b",
    textAlign: "center",
    marginTop: 35,
  },
});
