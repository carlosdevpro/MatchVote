import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

// =====================================
// TYPES
// =====================================

type Role = "manager" | "parent";

type VotingStatus = "waiting" | "open" | "closed" | "cancelled";

type Votes = Record<string, string>;

type Confirmation = "close" | "cancel" | "publish" | null;

// =====================================
// TEMPORARY DATA
// =====================================

const players = ["Player 1", "Player 2", "Player 3", "Player 4", "Player 5"];

const parents = [
  "Parent 1",
  "Parent 2",
  "Parent 3",
  "Parent 4",
  "Parent 5",
  "Parent 6",
  "Parent 7",
  "Parent 8",
  "Parent 9",
  "Parent 10",
];

// =====================================
// REUSABLE BUTTON COMPONENT
// =====================================

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  colour?: string;
};

function ActionButton({
  label,
  onPress,
  disabled = false,
  colour = "#166534",
}: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.actionButton,
        { backgroundColor: colour },
        disabled && styles.disabledButton,
      ]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

// =====================================
// REUSABLE PARTICIPATION COMPONENT
// =====================================

type ParticipationProps = {
  totalVotes: number;
  totalParents: number;
};

function ParticipationCard({ totalVotes, totalParents }: ParticipationProps) {
  const percentage =
    totalParents > 0 ? Math.round((totalVotes / totalParents) * 100) : 0;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Parent participation</Text>

      <View style={styles.resultHeader}>
        <Text style={styles.statNumber}>
          {totalVotes}/{totalParents}
        </Text>

        <Text style={styles.percentage}>{percentage}%</Text>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${percentage}%` }]} />
      </View>

      <Text style={styles.footer}>
        {totalParents - totalVotes} parents yet to vote
      </Text>
    </View>
  );
}

// =====================================
// REUSABLE PLAYER SELECTION
// =====================================

type PlayerSelectionProps = {
  selected: string | null;
  onSelect: (player: string) => void;
};

function PlayerSelection({ selected, onSelect }: PlayerSelectionProps) {
  return (
    <View>
      {players.map((player) => (
        <Pressable
          key={player}
          onPress={() => onSelect(player)}
          style={[
            styles.playerButton,
            selected === player && styles.activeButton,
          ]}
        >
          <Text style={styles.playerText}>{player}</Text>

          <Text style={styles.greenText}>
            {selected === player ? "✓" : "○"}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// =====================================
// MAIN APPLICATION
// =====================================

export default function HomeScreen() {
  // =====================================
  // STATE
  // =====================================

  const [role, setRole] = useState<Role>("manager");

  const [votingStatus, setVotingStatus] = useState<VotingStatus>("waiting");

  const [activeParent, setActiveParent] = useState("Parent 1");

  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);

  const [votes, setVotes] = useState<Votes>({});

  const [managerWinner, setManagerWinner] = useState<string | null>(null);

  const [awardsPublished, setAwardsPublished] = useState(false);

  const [confirmation, setConfirmation] = useState<Confirmation>(null);

  const [notification, setNotification] = useState("");

  const [showOutstanding, setShowOutstanding] = useState(false);

  // =====================================
  // VOTING CALCULATIONS
  // =====================================

  const submittedVote = votes[activeParent];

  const totalVotes = Object.keys(votes).length;

  const outstandingParents = parents.filter((parent) => !votes[parent]);

  const results = players.map((player) => ({
    player,
    count: Object.values(votes).filter((vote) => vote === player).length,
  }));

  const highestVotes = Math.max(0, ...results.map((result) => result.count));

  const winners = results.filter(
    (result) => result.count === highestVotes && highestVotes > 0,
  );

  // =====================================
  // ROLE SWITCHING
  // =====================================

  const switchRole = (newRole: Role) => {
    setRole(newRole);
    setConfirmation(null);
    setSelectedPlayer(null);
  };

  // =====================================
  // ACTIVATE VOTING
  // =====================================

  const activateVoting = () => {
    if (role !== "manager" || votingStatus !== "waiting" || awardsPublished) {
      return;
    }

    setVotingStatus("open");

    setNotification(
      `Voting notification simulated for all ${parents.length} parents.`,
    );
  };

  // =====================================
  // REQUEST TO CLOSE VOTING
  // =====================================

  const requestCloseVoting = () => {
    if (
      role !== "manager" ||
      votingStatus !== "open" ||
      totalVotes === 0 ||
      awardsPublished
    ) {
      return;
    }

    setConfirmation("close");
  };

  // =====================================
  // CONFIRM CLOSING
  // =====================================

  const closeVoting = () => {
    if (
      role !== "manager" ||
      votingStatus !== "open" ||
      totalVotes === 0 ||
      awardsPublished ||
      confirmation !== "close"
    ) {
      return;
    }

    setVotingStatus("closed");
    setConfirmation(null);
    setNotification("");
    setSelectedPlayer(null);
  };

  // =====================================
  // REOPEN VOTING
  // Existing votes are retained
  // =====================================

  const reopenVoting = () => {
    if (role !== "manager" || votingStatus !== "closed" || awardsPublished) {
      return;
    }

    setVotingStatus("open");
    setConfirmation(null);
    setSelectedPlayer(null);

    setNotification("Voting reopened. All existing votes have been retained.");
  };

  // =====================================
  // REQUEST CANCELLATION
  // =====================================

  const requestCancelVoting = () => {
    if (
      role !== "manager" ||
      awardsPublished ||
      (votingStatus !== "open" && votingStatus !== "closed")
    ) {
      return;
    }

    setConfirmation("cancel");
  };

  // =====================================
  // CANCEL VOTING
  // All current votes are cleared
  // =====================================

  const cancelVoting = () => {
    if (
      role !== "manager" ||
      awardsPublished ||
      confirmation !== "cancel" ||
      (votingStatus !== "open" && votingStatus !== "closed")
    ) {
      return;
    }

    setVotingStatus("cancelled");
    setVotes({});
    setSelectedPlayer(null);
    setConfirmation(null);

    setNotification("Voting cancelled. Previous votes have been cleared.");
  };

  // =====================================
  // RESTART VOTING
  // Starts a completely fresh session
  // =====================================

  const restartVoting = () => {
    if (role !== "manager" || votingStatus !== "cancelled" || awardsPublished) {
      return;
    }

    setVotes({});
    setSelectedPlayer(null);
    setVotingStatus("open");
    setConfirmation(null);

    setNotification(
      `Voting restarted. Notification simulated for all ${parents.length} parents.`,
    );
  };

  // =====================================
  // REMIND PARENTS
  // =====================================

  const remindParents = () => {
    if (
      role !== "manager" ||
      votingStatus !== "open" ||
      outstandingParents.length === 0 ||
      awardsPublished
    ) {
      return;
    }

    setNotification(
      `Reminder simulated for ${outstandingParents.length} outstanding parents.`,
    );

    console.log("Reminder recipients:", outstandingParents);
  };

  // =====================================
  // PARENT ACCOUNT SWITCHING
  // =====================================

  const switchParent = (parent: string) => {
    setActiveParent(parent);
    setSelectedPlayer(null);
  };

  // =====================================
  // SUBMIT VOTE
  // =====================================

  const submitVote = () => {
    if (
      role !== "parent" ||
      votingStatus !== "open" ||
      !selectedPlayer ||
      submittedVote ||
      awardsPublished ||
      !players.includes(selectedPlayer)
    ) {
      return;
    }

    const player = selectedPlayer;

    setVotes((previousVotes) => {
      // Prevent duplicate voting
      if (previousVotes[activeParent]) {
        return previousVotes;
      }

      return {
        ...previousVotes,
        [activeParent]: player,
      };
    });

    setSelectedPlayer(null);
  };

  // =====================================
  // MANAGER'S AWARD
  // =====================================

  const selectManagerWinner = (player: string) => {
    if (
      role !== "manager" ||
      awardsPublished ||
      !players.includes(player) ||
      (votingStatus !== "closed" && votingStatus !== "cancelled")
    ) {
      return;
    }

    setManagerWinner(player);
  };

  // =====================================
  // REQUEST TO PUBLISH AWARDS
  // =====================================

  const requestPublishAwards = () => {
    if (
      role !== "manager" ||
      !managerWinner ||
      awardsPublished ||
      (votingStatus !== "closed" && votingStatus !== "cancelled")
    ) {
      return;
    }

    setConfirmation("publish");
  };

  // =====================================
  // PUBLISH AWARDS
  // =====================================

  const publishAwards = () => {
    if (
      role !== "manager" ||
      !managerWinner ||
      awardsPublished ||
      confirmation !== "publish" ||
      (votingStatus !== "closed" && votingStatus !== "cancelled")
    ) {
      return;
    }

    setAwardsPublished(true);
    setConfirmation(null);

    setNotification("Awards published. Parent notification simulated.");
  };

  // =====================================
  // DEVELOPMENT RESET
  // =====================================

  const resetDemo = () => {
    setRole("manager");
    setVotingStatus("waiting");
    setActiveParent("Parent 1");
    setSelectedPlayer(null);
    setVotes({});
    setManagerWinner(null);
    setAwardsPublished(false);
    setConfirmation(null);
    setNotification("");
    setShowOutstanding(false);
  };

  // =====================================
  // STATUS LABEL
  // =====================================

  const statusLabel = awardsPublished
    ? "Awards published"
    : votingStatus === "waiting"
      ? "Waiting to open"
      : votingStatus === "open"
        ? "Voting open"
        : votingStatus === "cancelled"
          ? "Voting cancelled"
          : "Voting closed";

  // =====================================
  // AWARD CARDS
  // =====================================

  const renderAwards = (showVoteCounts: boolean) => (
    <View>
      {/* PARENTS' AWARD */}

      <View style={styles.parentsAwardCard}>
        <Text style={styles.trophy}>🏆</Text>

        <Text style={styles.goldLabel}>
          {winners.length > 1
            ? "Joint Parents' Players of the Match"
            : "Parents' Player of the Match"}
        </Text>

        {winners.length === 0 ? (
          <Text style={styles.winnerName}>No award this match</Text>
        ) : (
          winners.map((winner) => (
            <View key={winner.player} style={styles.winnerItem}>
              <Text style={styles.winnerName}>{winner.player}</Text>

              {showVoteCounts && (
                <Text style={styles.greenText}>
                  {winner.count} {winner.count === 1 ? "vote" : "votes"}
                </Text>
              )}
            </View>
          ))
        )}

        {winners.length > 1 && (
          <Text style={styles.footer}>These players share the award.</Text>
        )}
      </View>

      {/* MANAGER'S AWARD */}

      {awardsPublished && (
        <View style={styles.managerAwardCard}>
          <Text style={styles.trophy}>🏅</Text>

          <Text style={styles.blueLabel}>Manager's Player of the Match</Text>

          <Text style={styles.winnerName}>{managerWinner}</Text>

          <Text style={styles.footer}>Congratulations!</Text>
        </View>
      )}
    </View>
  );

  // =====================================
  // FRONT END
  // =====================================

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.container}>
        {/* APPLICATION HEADER */}

        <Text style={styles.logo}>🏆</Text>

        <Text style={styles.title}>MatchVote</Text>

        <Text style={styles.subtitle}>Every performance counts</Text>

        {/* DEVELOPMENT ROLE SWITCHER */}

        <Text style={styles.developmentLabel}>Development role switcher</Text>

        <View style={styles.row}>
          {(["manager", "parent"] as Role[]).map((item) => (
            <Pressable
              key={item}
              onPress={() => switchRole(item)}
              style={[styles.roleButton, role === item && styles.activeButton]}
            >
              <Text style={styles.buttonText}>
                {item === "manager" ? "Manager" : "Parent"}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* MATCH INFORMATION */}

        <View style={styles.matchCard}>
          <Text style={styles.label}>Today's fixture</Text>

          <Text style={styles.matchTitle}>Home vs Away</Text>

          <Text
            style={[
              styles.label,
              votingStatus === "open" && styles.greenText,
              votingStatus === "cancelled" &&
                !awardsPublished &&
                styles.redText,
              awardsPublished && styles.greenText,
            ]}
          >
            {statusLabel}
          </Text>
        </View>

        {/* ============================== */}
        {/* MANAGER DASHBOARD              */}
        {/* ============================== */}

        {role === "manager" && (
          <View>
            <Text style={styles.heading}>Manager dashboard</Text>

            {/* TEAM STATISTICS */}

            <View style={styles.row}>
              <View style={styles.statCard}>
                <Text style={styles.label}>Players</Text>

                <Text style={styles.statNumber}>{players.length}</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.label}>Registered parents</Text>

                <Text style={styles.statNumber}>{parents.length}</Text>
              </View>
            </View>

            {/* REUSABLE PARTICIPATION CARD */}

            {votingStatus !== "cancelled" && (
              <ParticipationCard
                totalVotes={totalVotes}
                totalParents={parents.length}
              />
            )}

            {/* WAITING TO ACTIVATE */}

            {votingStatus === "waiting" && !awardsPublished && (
              <ActionButton label="Activate Voting" onPress={activateVoting} />
            )}

            {/* OPEN VOTING CONTROLS */}

            {votingStatus === "open" && !awardsPublished && (
              <View>
                <ActionButton
                  label={`Remind Parents (${outstandingParents.length})`}
                  onPress={remindParents}
                  colour="#1d4ed8"
                  disabled={
                    outstandingParents.length === 0 || confirmation !== null
                  }
                />

                {/* OUTSTANDING PARENTS */}

                {outstandingParents.length > 0 && (
                  <View>
                    <Pressable
                      onPress={() => setShowOutstanding(!showOutstanding)}
                      style={styles.outlineButton}
                    >
                      <Text style={styles.label}>
                        {showOutstanding
                          ? "Hide outstanding parents"
                          : "View outstanding parents"}
                      </Text>
                    </Pressable>

                    {showOutstanding && (
                      <View style={styles.card}>
                        {outstandingParents.map((parent) => (
                          <Text key={parent} style={styles.outstandingName}>
                            ○ {parent}
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                )}

                <ActionButton
                  label="Close Voting"
                  onPress={requestCloseVoting}
                  colour="#b91c1c"
                  disabled={totalVotes === 0 || confirmation !== null}
                />

                {totalVotes === 0 && (
                  <Text style={styles.warningText}>
                    At least one vote must be received before voting can close.
                  </Text>
                )}

                <ActionButton
                  label="Cancel Voting"
                  onPress={requestCancelVoting}
                  colour="#374151"
                  disabled={confirmation !== null}
                />

                <Text style={styles.footer}>
                  Individual player results remain hidden until voting closes.
                </Text>
              </View>
            )}

            {/* CANCELLED VOTING */}

            {votingStatus === "cancelled" && !awardsPublished && (
              <View>
                <View style={styles.card}>
                  <Text style={styles.warningText}>
                    Voting has been cancelled. Previous votes have been cleared.
                  </Text>

                  <Text style={styles.footer}>
                    You can restart voting or publish the manager's award only.
                  </Text>
                </View>

                <ActionButton
                  label="Restart Voting"
                  onPress={restartVoting}
                  disabled={confirmation !== null}
                />
              </View>
            )}

            {/* CLOSED VOTING */}

            {votingStatus === "closed" && !awardsPublished && (
              <View>
                <ActionButton
                  label="Reopen Voting"
                  onPress={reopenVoting}
                  colour="#1d4ed8"
                  disabled={confirmation !== null}
                />

                <ActionButton
                  label="Cancel Voting"
                  onPress={requestCancelVoting}
                  colour="#374151"
                  disabled={confirmation !== null}
                />

                <Text style={styles.footer}>
                  Reopening voting retains all previously submitted votes.
                </Text>
              </View>
            )}

            {/* NOTIFICATION MESSAGE */}

            {notification !== "" && (
              <View style={styles.notificationCard}>
                <Text style={styles.notification}>🔔 {notification}</Text>
              </View>
            )}

            {/* RESULTS AND AWARDS */}

            {(votingStatus === "closed" || votingStatus === "cancelled") && (
              <View>
                {renderAwards(true)}

                {/* PRIVATE VOTING BREAKDOWN */}

                {votingStatus === "closed" && (
                  <View>
                    <Text style={styles.heading}>Final voting results</Text>

                    <Text style={styles.instructions}>
                      Only visible to the manager
                    </Text>

                    {results.map((result) => (
                      <View key={result.player} style={styles.resultCard}>
                        <View style={styles.resultHeader}>
                          <Text style={styles.playerText}>{result.player}</Text>

                          <Text style={styles.greenText}>
                            {result.count}{" "}
                            {result.count === 1 ? "vote" : "votes"}
                          </Text>
                        </View>

                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${
                                  totalVotes > 0
                                    ? (result.count / totalVotes) * 100
                                    : 0
                                }%`,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {/* MANAGER'S SELECTION */}

                {!awardsPublished && (
                  <View style={styles.section}>
                    <Text style={styles.heading}>
                      Manager's Player of the Match
                    </Text>

                    <Text style={styles.instructions}>
                      Select your own award winner.
                    </Text>

                    <PlayerSelection
                      selected={managerWinner}
                      onSelect={selectManagerWinner}
                    />

                    <ActionButton
                      label={
                        votingStatus === "cancelled"
                          ? "Publish Manager's Award"
                          : "Publish Awards"
                      }
                      onPress={requestPublishAwards}
                      disabled={!managerWinner || confirmation !== null}
                    />
                  </View>
                )}

                {/* PUBLISHED CONFIRMATION */}

                {awardsPublished && (
                  <View style={styles.messageCard}>
                    <Text style={styles.successIcon}>✓</Text>

                    <Text style={styles.heading}>Awards published!</Text>

                    <Text style={styles.messageText}>
                      Voting is permanently locked for this fixture.
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* ============================ */}
            {/* CONFIRMATION PANEL           */}
            {/* ============================ */}

            {confirmation !== null && (
              <View style={styles.confirmationCard}>
                <Text style={styles.trophy}>⚠️</Text>

                <Text style={styles.heading}>
                  {confirmation === "close"
                    ? "Close voting?"
                    : confirmation === "cancel"
                      ? "Cancel voting?"
                      : "Publish awards?"}
                </Text>

                <Text style={styles.messageText}>
                  {confirmation === "close"
                    ? outstandingParents.length === 0
                      ? "All parents have voted. Are you ready to close voting?"
                      : `${outstandingParents.length} parents have not voted yet. Are you sure you want to close voting?`
                    : confirmation === "cancel"
                      ? `Cancelling will discard all ${totalVotes} submitted votes. You can restart a fresh voting session before publishing awards.`
                      : "Publishing awards will notify parents and permanently lock voting for this fixture."}
                </Text>

                <ActionButton
                  label="Go Back"
                  colour="#374151"
                  onPress={() => setConfirmation(null)}
                />

                <ActionButton
                  label={
                    confirmation === "close"
                      ? "Confirm Close Voting"
                      : confirmation === "cancel"
                        ? "Confirm Cancellation"
                        : "Confirm Publish Awards"
                  }
                  colour={confirmation === "publish" ? "#166534" : "#b91c1c"}
                  onPress={
                    confirmation === "close"
                      ? closeVoting
                      : confirmation === "cancel"
                        ? cancelVoting
                        : publishAwards
                  }
                />
              </View>
            )}
          </View>
        )}

        {/* ============================== */}
        {/* PARENT DASHBOARD               */}
        {/* ============================== */}

        {role === "parent" && (
          <View>
            <Text style={styles.heading}>Parent dashboard</Text>

            {/* SIMULATED PARENT ACCOUNTS */}

            <Text style={styles.developmentLabel}>
              Select a simulated parent account
            </Text>

            <View style={styles.parentGrid}>
              {parents.map((parent) => (
                <Pressable
                  key={parent}
                  onPress={() => switchParent(parent)}
                  style={[
                    styles.parentButton,
                    activeParent === parent && styles.activeButton,
                  ]}
                >
                  <Text style={styles.parentButtonText}>{parent}</Text>

                  {activeParent === parent && submittedVote && (
                    <Text style={styles.votedLabel}>✓ Voted</Text>
                  )}
                </Pressable>
              ))}
            </View>

            <Text style={styles.notification}>
              Signed in as: {activeParent}
            </Text>

            {/* PARENT PARTICIPATION */}

            {votingStatus !== "cancelled" && (
              <ParticipationCard
                totalVotes={totalVotes}
                totalParents={parents.length}
              />
            )}

            {/* PUBLISHED AWARDS */}

            {awardsPublished ? (
              <View>
                <Text style={styles.heading}>Match awards</Text>

                {renderAwards(false)}

                <Text style={styles.footer}>
                  Thank you for supporting your team.
                </Text>
              </View>
            ) : votingStatus === "cancelled" ? (
              /* CANCELLED VOTING MESSAGE */

              <View style={styles.messageCard}>
                <Text style={styles.trophy}>⚠️</Text>

                <Text style={styles.heading}>Voting cancelled</Text>

                <Text style={styles.messageText}>
                  Your manager has cancelled this voting session. Please wait
                  for further updates.
                </Text>
              </View>
            ) : votingStatus === "closed" ? (
              /* AWAITING AWARDS */

              <View style={styles.messageCard}>
                <Text style={styles.trophy}>⏳</Text>

                <Text style={styles.heading}>Awaiting match awards</Text>

                {submittedVote && (
                  <Text style={styles.notification}>
                    You voted for {submittedVote}
                  </Text>
                )}

                <Text style={styles.messageText}>
                  Voting has closed. Your manager will announce the winners
                  shortly.
                </Text>
              </View>
            ) : submittedVote ? (
              /* VOTE ALREADY SUBMITTED */

              <View style={styles.messageCard}>
                <Text style={styles.successIcon}>✓</Text>

                <Text style={styles.heading}>Vote submitted!</Text>

                <Text style={styles.notification}>
                  You voted for {submittedVote}
                </Text>

                <Text style={styles.messageText}>
                  Thank you for taking part.
                </Text>
              </View>
            ) : votingStatus === "open" ? (
              /* VOTING SCREEN */

              <View style={styles.section}>
                <Text style={styles.heading}>Parents' Player of the Match</Text>

                <Text style={styles.instructions}>
                  Have your say and support your team!
                </Text>

                <PlayerSelection
                  selected={selectedPlayer}
                  onSelect={setSelectedPlayer}
                />

                <ActionButton
                  label="Submit Vote"
                  onPress={submitVote}
                  disabled={!selectedPlayer}
                />

                <Text style={styles.footer}>
                  One vote per parent, per match.
                </Text>
              </View>
            ) : (
              /* WAITING FOR VOTING */

              <View style={styles.messageCard}>
                <Text style={styles.trophy}>⏳</Text>

                <Text style={styles.heading}>Voting not yet open</Text>

                <Text style={styles.messageText}>
                  Please wait for your manager to activate voting.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* DEVELOPMENT RESET */}

        {role === "manager" && (
          <Pressable onPress={resetDemo} style={styles.resetButton}>
            <Text style={styles.label}>Reset Development Demo</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

// =====================================
// STYLING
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
    padding: 24,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },

  logo: {
    fontSize: 40,
    textAlign: "center",
    marginTop: 20,
    marginBottom: 10,
  },

  title: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
  },

  subtitle: {
    fontSize: 16,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 25,
  },

  developmentLabel: {
    color: "#94a3b8",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 10,
  },

  row: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },

  roleButton: {
    flex: 1,
    padding: 14,
    backgroundColor: "#203329",
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#35463c",
  },

  activeButton: {
    backgroundColor: "#166534",
    borderColor: "#4ade80",
  },

  matchCard: {
    backgroundColor: "#203329",
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
    marginBottom: 25,
  },

  label: {
    color: "#94a3b8",
    fontSize: 14,
  },

  matchTitle: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "bold",
    marginVertical: 10,
  },

  greenText: {
    color: "#4ade80",
    fontSize: 16,
  },

  redText: {
    color: "#f87171",
  },

  heading: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 15,
  },

  section: {
    marginTop: 25,
  },

  card: {
    backgroundColor: "#203329",
    padding: 20,
    borderRadius: 12,
    marginBottom: 15,
  },

  statCard: {
    flex: 1,
    backgroundColor: "#203329",
    padding: 18,
    borderRadius: 12,
  },

  statNumber: {
    color: "#ffffff",
    fontSize: 30,
    fontWeight: "bold",
    marginTop: 5,
  },

  percentage: {
    color: "#4ade80",
    fontSize: 25,
    fontWeight: "bold",
  },

  progressTrack: {
    height: 9,
    backgroundColor: "#35463c",
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 10,
  },

  progressFill: {
    height: "100%",
    backgroundColor: "#4ade80",
    borderRadius: 10,
  },

  actionButton: {
    padding: 17,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 12,
  },

  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
  },

  disabledButton: {
    backgroundColor: "#35463c",
    opacity: 0.5,
  },

  outlineButton: {
    borderWidth: 1,
    borderColor: "#35463c",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    marginVertical: 10,
  },

  outstandingName: {
    color: "#ffffff",
    fontSize: 15,
    marginVertical: 6,
  },

  notificationCard: {
    backgroundColor: "#203329",
    borderRadius: 10,
    padding: 12,
    marginTop: 15,
  },

  notification: {
    color: "#86efac",
    textAlign: "center",
    marginVertical: 10,
    fontSize: 14,
    lineHeight: 21,
  },

  warningText: {
    color: "#fbbf24",
    fontSize: 14,
    textAlign: "center",
    marginVertical: 12,
    lineHeight: 22,
  },

  instructions: {
    color: "#94a3b8",
    marginBottom: 20,
    fontSize: 15,
  },

  playerButton: {
    backgroundColor: "#203329",
    padding: 16,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#35463c",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  playerText: {
    color: "#ffffff",
    fontSize: 18,
  },

  footer: {
    color: "#94a3b8",
    fontSize: 13,
    textAlign: "center",
    marginTop: 15,
    lineHeight: 20,
  },

  messageCard: {
    backgroundColor: "#203329",
    padding: 25,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 15,
  },

  successIcon: {
    fontSize: 60,
    color: "#4ade80",
    marginBottom: 15,
  },

  messageText: {
    color: "#94a3b8",
    fontSize: 15,
    lineHeight: 24,
    textAlign: "center",
  },

  parentGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 15,
  },

  parentButton: {
    flexBasis: "30%",
    flexGrow: 1,
    backgroundColor: "#203329",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#35463c",
    padding: 12,
    alignItems: "center",
  },

  parentButtonText: {
    color: "#ffffff",
    fontSize: 14,
  },

  votedLabel: {
    color: "#4ade80",
    fontSize: 11,
    marginTop: 5,
  },

  parentsAwardCard: {
    backgroundColor: "#203329",
    borderWidth: 1,
    borderColor: "#eab308",
    borderRadius: 16,
    padding: 25,
    alignItems: "center",
    marginVertical: 20,
  },

  managerAwardCard: {
    backgroundColor: "#203329",
    borderWidth: 1,
    borderColor: "#60a5fa",
    borderRadius: 16,
    padding: 25,
    alignItems: "center",
    marginVertical: 15,
  },

  trophy: {
    fontSize: 40,
    marginBottom: 15,
    textAlign: "center",
  },

  goldLabel: {
    color: "#eab308",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 15,
  },

  blueLabel: {
    color: "#93c5fd",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 15,
  },

  winnerItem: {
    alignItems: "center",
    marginBottom: 10,
  },

  winnerName: {
    color: "#ffffff",
    fontSize: 26,
    fontWeight: "bold",
    textAlign: "center",
    marginVertical: 5,
  },

  resultCard: {
    backgroundColor: "#203329",
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },

  resultHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },

  confirmationCard: {
    backgroundColor: "#203329",
    borderWidth: 1,
    borderColor: "#eab308",
    borderRadius: 12,
    padding: 20,
    marginTop: 25,
  },

  resetButton: {
    padding: 15,
    marginTop: 30,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#35463c",
    borderRadius: 10,
    alignItems: "center",
  },
});
