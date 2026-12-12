import { useRouter } from "expo-router";

import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";

import ActionButton from "../components/ActionButton";

// =====================================
// MATCHVOTE WELCOME SCREEN
// =====================================

export default function WelcomeScreen() {
  // Expo Router allows us to navigate
  // between different application screens.

  const router = useRouter();

  // =====================================
  // CREATE A CLUB
  // =====================================

  const handleCreateClub = () => {
    // Temporary placeholder.
    // We will build club registration
    // in a future development step.

    Alert.alert("Create a Club", "Club registration is coming soon.");
  };

  // =====================================
  // JOIN A TEAM
  // =====================================

  const handleJoinTeam = () => {
    // Temporary placeholder.
    // Parents will eventually enter
    // their unique team joining code.

    Alert.alert("Join a Team", "Team registration is coming soon.");
  };

  // =====================================
  // SIGN IN
  // =====================================

  const handleSignIn = () => {
    // Temporary placeholder.
    // Authentication will be connected
    // to our database later.

    Alert.alert("Sign In", "Account sign in is coming soon.");
  };

  // =====================================
  // OPEN EXISTING VOTING DEMO
  // =====================================

  const handleOpenVoting = () => {
    // Navigate to src/app/voting.tsx.

    router.push("/voting");
  };

  // =====================================
  // WELCOME SCREEN INTERFACE
  // =====================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.container}>
        {/* APPLICATION BRANDING */}

        <View style={styles.brandContainer}>
          <Text style={styles.logo}>⚽</Text>

          <Text style={styles.appName}>MatchVote</Text>

          <Text style={styles.tagline}>Every performance counts</Text>
        </View>

        {/* WELCOME MESSAGE */}

        <View style={styles.welcomeContainer}>
          <Text style={styles.heading}>Welcome to MatchVote</Text>

          <Text style={styles.description}>
            Bring your football community together, one match at a time.
          </Text>
        </View>

        {/* CREATE A CLUB */}

        <View style={styles.optionContainer}>
          <ActionButton label="Create a Club" onPress={handleCreateClub} />

          <Text style={styles.optionDescription}>
            Register and manage your football club.
          </Text>
        </View>

        {/* JOIN A TEAM */}

        <View style={styles.optionContainer}>
          <ActionButton
            label="Join a Team"
            onPress={handleJoinTeam}
            colour="#203329"
          />

          <Text style={styles.optionDescription}>
            Connect with your team using a joining code.
          </Text>
        </View>

        {/* SIGN IN */}

        <View style={styles.optionContainer}>
          <ActionButton
            label="Sign In"
            onPress={handleSignIn}
            colour="#203329"
          />

          <Text style={styles.optionDescription}>
            Access your existing MatchVote account.
          </Text>
        </View>

        {/* TEMPORARY DEVELOPMENT ACCESS */}

        <View style={styles.developmentContainer}>
          <Text style={styles.developmentHeading}>Development Access</Text>

          <Text style={styles.developmentDescription}>
            Access the existing voting system while MatchVote is being
            developed.
          </Text>

          <ActionButton
            label="Open Voting Demo"
            onPress={handleOpenVoting}
            colour="#374151"
          />
        </View>

        {/* APPLICATION FOOTER */}

        <View style={styles.footer}>
          <Text style={styles.footerText}>MatchVote</Text>

          <Text style={styles.versionText}>Development Version</Text>
        </View>
      </View>
    </ScrollView>
  );
}

// =====================================
// WELCOME SCREEN STYLING
// =====================================

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#101c16",
  },

  scrollContent: {
    flexGrow: 1,
  },

  container: {
    flex: 1,
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
    padding: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },

  brandContainer: {
    alignItems: "center",
    marginBottom: 45,
  },

  logo: {
    fontSize: 65,
    marginBottom: 15,
  },

  appName: {
    fontSize: 42,
    fontWeight: "bold",
    color: "#ffffff",
  },

  tagline: {
    fontSize: 15,
    color: "#94a3b8",
    marginTop: 8,
    textAlign: "center",
  },

  welcomeContainer: {
    alignItems: "center",
    marginBottom: 25,
  },

  heading: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 12,
  },

  description: {
    fontSize: 16,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 24,
  },

  optionContainer: {
    marginBottom: 15,
  },

  optionDescription: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 10,
    lineHeight: 20,
  },

  developmentContainer: {
    marginTop: 25,
    paddingTop: 25,
    borderTopWidth: 1,
    borderTopColor: "#35463c",
  },

  developmentHeading: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#94a3b8",
    textAlign: "center",
    marginBottom: 10,
  },

  developmentDescription: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 5,
  },

  footer: {
    alignItems: "center",
    marginTop: 40,
  },

  footerText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#94a3b8",
  },

  versionText: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 5,
  },
});
